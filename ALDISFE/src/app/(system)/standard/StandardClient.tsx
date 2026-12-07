"use client";

import UiStandards from "@/components/common/UiStandards";
import { displayTableValue } from "@/lib/ui/presentation";
import { FormEvent, useEffect, useRef, useState } from "react";
import ModalPortal from "@/components/common/ModalPortal";
import {
  getIsoStandardsApi,
  createIsoStandardApi,
  updateIsoStandardApi,
  deleteIsoStandardApi,
  getIsoCategoriesApi,
  IsoStandardItem,
  IsoCategoryItem,
} from "@/lib/api";
import Swal from "@/lib/ui/alerts";

type ModalMode = "add" | "edit" | null;

type StandardForm = {
  code: string;
  version: string;
  title: string;
  categoryId: string;
  effectiveDate: string;
};

const emptyForm: StandardForm = {
  code: "",
  version: "",
  title: "",
  categoryId: "",
  effectiveDate: "",
};

type DataTableInstance = {
  destroy: () => void;
};

type JQueryDataTableElement = {
  DataTable: (options?: Record<string, unknown>) => DataTableInstance;
};

type JQueryStatic = {
  (element: HTMLElement): JQueryDataTableElement;
  fn?: {
    dataTable?: {
      isDataTable?: (element: HTMLElement) => boolean;
    };
  };
};

type DataTableWindow = Window & {
  jQuery?: JQueryStatic;
  $?: JQueryStatic;
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatDisplayDate(dateStr: string | null) {
  if (!dateStr) return "-";
  try {
    return DATE_FORMAT.format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

function StandardClientContent() {
  const [standards, setStandards] = useState<IsoStandardItem[]>([]);
  const [categories, setCategories] = useState<IsoCategoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<StandardForm>(emptyForm);

  const tableRef = useRef<HTMLTableElement>(null);
  const dataTableRef = useRef<DataTableInstance | null>(null);

  const isModalOpen = modalMode !== null;

  const loadData = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const [stdData, catData] = await Promise.all([
        getIsoStandardsApi(),
        getIsoCategoriesApi(),
      ]);

      if (dataTableRef.current) {
        try {
          dataTableRef.current.destroy();
        } catch {}
        dataTableRef.current = null;
      }

      setStandards(stdData.filter((s) => s.isActive));
      setCategories(catData.filter((c) => c.isActive));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Unable to load ISO standards.";
      Swal.fire("Error", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, []);

  function openAddModal() {
    setForm(emptyForm);
    setEditingId(null);
    setModalMode("add");
  }

  function openEditModal(std: IsoStandardItem) {
    setEditingId(std.id);
    setForm({
      code: std.code,
      version: std.version || "",
      title: std.title,
      categoryId: std.categoryId ? std.categoryId.toString() : "",
      effectiveDate: std.effectiveDate ? std.effectiveDate.slice(0, 10) : "",
    });
    setModalMode("edit");
  }

  function closeModal() {
    setModalMode(null);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setSubmitting(true);
      if (modalMode === "add") {
        await createIsoStandardApi({
          code: form.code.trim(),
          version: form.version.trim() || undefined,
          title: form.title.trim(),
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          effectiveDate: form.effectiveDate ? form.effectiveDate : null,
        });

        Swal.fire({
          icon: "success",
          text: `Standard "${form.code}" was added successfully.`,
          title: "Success",
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false,
          showCancelButton: false,
          showDenyButton: false,
        });
      } else if (modalMode === "edit" && editingId !== null) {
        await updateIsoStandardApi(editingId, {
          code: form.code.trim(),
          version: form.version.trim() || undefined,
          title: form.title.trim(),
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          effectiveDate: form.effectiveDate ? form.effectiveDate : null,
        });

        Swal.fire({
          icon: "success",
          text: "The ISO standard was updated successfully.",
          title: "Success",
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false,
          showCancelButton: false,
          showDenyButton: false,
        });
      }

      closeModal();
      await loadData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      Swal.fire("Request Failed", msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(std: IsoStandardItem) {
    const confirm = await Swal.fire({
      title: "Deactivate ISO Standard?",
      text: `Standard "${std.code} - ${std.title}" will be deactivated.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Deactivate",
      cancelButtonText: "Cancel",
    });

    if (confirm.isConfirmed) {
      try {
        await deleteIsoStandardApi(std.id);
        Swal.fire({
          icon: "success",
          text: "The ISO standard was deactivated successfully.",
          title: "Success",
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false,
          showCancelButton: false,
          showDenyButton: false,
        });
        await loadData();
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to deactivate the ISO standard.";
        Swal.fire("Error", msg, "error");
      }
    }
  }

  // DataTable Init / Destroy
  useEffect(() => {
    if (loading) return;

    let retryCount = 0;
    let retryTimer: number | null = null;
    let isMounted = true;

    function initDataTable() {
      if (!isMounted) return;

      const table = tableRef.current;
      const dataTableWindow = window as DataTableWindow;
      const jq = dataTableWindow.jQuery ?? dataTableWindow.$;

      if (!table || !jq || !jq.fn?.dataTable?.isDataTable) {
        retry();
        return;
      }

      if (typeof jq(table).DataTable !== "function") {
        retry();
        return;
      }

      if (jq.fn.dataTable.isDataTable(table)) {
        dataTableRef.current = jq(table).DataTable();
        return;
      }

      dataTableRef.current = jq(table).DataTable({
        pageLength: 10,
        lengthMenu: [10, 25, 50, 100],
        autoWidth: false,
        responsive: true,
        destroy: true,
      });
    }

    function retry() {
      if (retryCount >= 50) return;
      retryCount += 1;
      retryTimer = window.setTimeout(initDataTable, 100);
    }

    retryTimer = window.setTimeout(initDataTable, 0);

    return () => {
      isMounted = false;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (dataTableRef.current) {
        try {
          dataTableRef.current.destroy();
        } catch {}
        dataTableRef.current = null;
      }
    };
  }, [standards]);

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-file icon-gradient bg-malibu-beach" />
            </div>

            <div>ISO Standard Management</div>
          </div>
          <div className="page-title-actions">
            <button
              type="button"
              className="mb-2 mr-2 btn-hover-shine btn btn-shadow btn-primary"
              onClick={openAddModal}
            >
              <span className="btn-icon-wrapper pr-2 opacity-7">
                <i className="ion-android-add fa-w-20"></i>
              </span>
              Add Standard
            </button>
            <button
              type="button"
              className="mb-2 btn btn-outline-primary"
              onClick={() => loadData(true)}
              disabled={loading}
            >
              <i className="pe-7s-refresh mr-1"></i> Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="row">
        <div className="col">
          <div className="main-card card">
            <div className="card-body">
              {loading && standards.length === 0 ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                  </div>
                  <p className="mt-2 text-muted">Loading ISO standards...</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table
                    ref={tableRef}
                    data-datatable={standards.length > 0 ? "true" : undefined}
                    style={{ width: "100%" }}
                    className="table table-hover table-striped table-bordered"
                  >
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>No</th>
                        <th style={{ width: 120 }}>Code</th>
                        <th style={{ width: 100 }}>Version</th>
                        <th>Title</th>
                        <th>Category</th>
                        <th style={{ width: 150 }}>Effective Date</th>
                        <th className="text-center" style={{ width: 100 }}>
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {standards.map((std, index) => (
                        <tr key={std.id}>
                          <td>{displayTableValue(index + 1)}</td>
                          <td>{displayTableValue(std.code)}</td>
                          <td>{displayTableValue(std.version || "-")}</td>
                          <td>{displayTableValue(std.title)}</td>
                          <td>{displayTableValue(std.categoryName)}</td>
                          <td>
                            {displayTableValue(
                              formatDisplayDate(std.effectiveDate),
                            )}
                          </td>
                          <td className="text-center">
                            <div className="d-flex justify-content-center align-items-center">
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                                title="Edit Standard"
                                onClick={() => openEditModal(std)}
                              >
                                <i className="lnr-pencil" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-danger btn-sm"
                                title="Delete Standard"
                                onClick={() => handleDelete(std)}
                              >
                                <i className="lnr-trash" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <ModalPortal>
          <div
            className="modal fade show aldis-modal"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="modal-dialog aldis-modal-dialog aldis-modal-lg"
              role="document"
            >
              <form className="modal-content" onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title font-weight-bold">
                    {modalMode === "add"
                      ? "Add ISO Standard"
                      : "Edit ISO Standard"}
                  </h5>

                  <button
                    type="button"
                    className="close"
                    aria-label="Close"
                    onClick={closeModal}
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>

                <div className="modal-body">
                  <div className="form-row">
                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="code" className="font-weight-semibold">
                          Standard Code <span className="text-danger">*</span>
                        </label>
                        <input
                          id="code"
                          name="code"
                          type="text"
                          className="form-control"
                          placeholder="Example: ISO 9001, ISO 14001, ISO 45001"
                          value={form.code}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              code: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="version"
                          className="font-weight-semibold"
                        >
                          Standard Version
                        </label>
                        <input
                          id="version"
                          name="version"
                          type="text"
                          className="form-control"
                          placeholder="Example: 2015, 2018"
                          value={form.version}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              version: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="col-md-12">
                      <div className="position-relative form-group">
                        <label htmlFor="title" className="font-weight-semibold">
                          Standard Title <span className="text-danger">*</span>
                        </label>
                        <input
                          id="title"
                          name="title"
                          type="text"
                          className="form-control"
                          placeholder="Example: Quality Management Systems - Requirements"
                          value={form.title}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              title: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="category"
                          className="font-weight-semibold"
                        >
                          Category
                        </label>
                        <select
                          data-placeholder="Select Category"
                          data-hide-search="false"
                          data-allow-clear="false"
                          id="category"
                          name="category"
                          className="form-control aldis-select2"
                          value={form.categoryId}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              categoryId: event.target.value,
                            }))
                          }
                        >
                          <option value="">Select Category</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="effectiveDate"
                          className="font-weight-semibold"
                        >
                          Effective Date
                        </label>
                        <input
                          id="effectiveDate"
                          name="effectiveDate"
                          type="date"
                          className="form-control"
                          value={form.effectiveDate}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              effectiveDate: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={closeModal}
                    disabled={submitting}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm mr-1"
                          role="status"
                          aria-hidden="true"
                        ></span>
                        Saving...
                      </>
                    ) : modalMode === "add" ? (
                      "Save Standard"
                    ) : (
                      "Update Standard"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div
            className="modal-backdrop fade show aldis-modal-backdrop"
            onClick={closeModal}
          />
        </ModalPortal>
      )}
    </>
  );
}

export default function StandardClient() {
  return (
    <>
      <UiStandards />
      <StandardClientContent />
    </>
  );
}
