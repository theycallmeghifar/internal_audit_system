"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Swal from "sweetalert2";
import { useStandard } from "@/hooks/standard/use-standard";
import type { IsoStandard } from "@/types/standard/standard.type";
import type { IsoCategory } from "@/types/category/category.type";
import ModalPortal from "@/components/common/ModalPortal";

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

type StandardClientProps = {
  initialStandards: IsoStandard[];
  categories: IsoCategory[];
};

export default function StandardClient({
  initialStandards,
  categories,
}: StandardClientProps) {
  const {
    standards,
    isSaving,
    isRefreshing,
    handleCreateStandard,
    refreshStandards,
  } = useStandard(initialStandards, 2);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<StandardForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const isBusy = isSubmitting || isSaving || isRefreshing;
  const activeCategories = categories.filter(
    (category) => category.isActive === true,
  );

  function openAddModal() {
    const today = new Date();
    const effectiveDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    setForm({ ...emptyForm, effectiveDate });
    setFormError(null);
    setIsModalOpen(true);
  }

  function resetModal() {
    setIsModalOpen(false);
    setForm(emptyForm);
    setFormError(null);
  }

  function closeModal() {
    if (!isBusy) {
      resetModal();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    const code = form.code.trim();
    const version = form.version.trim();
    const title = form.title.trim();
    const categoryId = Number(form.categoryId);
    const effectiveDate = form.effectiveDate;

    if (!code || !version || !title || !effectiveDate) {
      setFormError(
        "Standard code, version, title and effective date are required.",
      );
      return;
    }

    if (
      !Number.isSafeInteger(categoryId) ||
      !activeCategories.some((category) => category.id === categoryId)
    ) {
      setFormError("Please select an active category.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      let saved: boolean;

      try {
        saved = await handleCreateStandard({
          code,
          version,
          title,
          categoryId,
          effectiveDate,
        });
      } catch (error) {
        await Swal.fire({
          icon: "error",
          title: "Failed to save",
          text:
            error instanceof Error
              ? error.message
              : "Failed to save ISO standard.",
          confirmButtonText: "OK",
        });
        return;
      }

      if (!saved) {
        return;
      }

      resetModal();

      await Swal.fire({
        icon: "success",
        title: "Success",
        text: "ISO standard saved successfully.",
        confirmButtonText: "OK",
      });

      try {
        await refreshStandards();
      } catch (error) {
        await Swal.fire({
          icon: "warning",
          title: "Failed to reload table",
          text:
            error instanceof Error
              ? `ISO standard was saved, but the table could not be reloaded. ${error.message}`
              : "ISO standard was saved, but the table could not be reloaded.",
          confirmButtonText: "OK",
        });
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-file icon-gradient bg-malibu-beach" />
            </div>

            <div>ISO Standard</div>
          </div>
          <div className="page-title-actions">
            <button
              type="button"
              className="mb-2 mr-2 btn-hover-shine btn btn-shadow btn-primary"
              onClick={openAddModal}
              disabled={isBusy || activeCategories.length === 0}
            >
              <span className="btn-icon-wrapper pr-2 opacity-7">
                <i className="ion-android-add fa-w-20"></i>
              </span>
              Add Data
            </button>
          </div>
        </div>
      </div>

      {activeCategories.length === 0 && (
        <div className="alert alert-info" role="status">
          Add an active ISO category before creating a standard.
        </div>
      )}

      <div className="row">
        <div className="col">
          <div className="main-card card">
            <div className="card-body">
              {isRefreshing ? (
                <div
                  className="d-flex justify-content-center align-items-center py-5"
                  role="status"
                  aria-live="polite"
                >
                  <span
                    className="spinner-border spinner-border-sm mr-2"
                    aria-hidden="true"
                  />
                  <span>Reloading table...</span>
                </div>
              ) : standards.length > 0 ? (
                <StandardTable
                  key={JSON.stringify(standards)}
                  standards={standards}
                  categories={categories}
                />
              ) : (
                <div className="text-center text-muted py-4" role="status">
                  No ISO standards available.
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
            aria-labelledby="standard-modal-title"
          >
            <div
              className="modal-dialog aldis-modal-dialog aldis-modal-lg"
              role="document"
            >
              <form className="modal-content" onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 id="standard-modal-title" className="modal-title">
                    Add Standard
                  </h5>

                  <button
                    type="button"
                    className="close"
                    aria-label="Close"
                    onClick={closeModal}
                    disabled={isBusy}
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>

                <div className="modal-body">
                  {formError && (
                    <div className="alert alert-danger" role="alert">
                      {formError}
                    </div>
                  )}
                  <div className="form-row">
                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="code">Standard Code</label>
                        <input
                          id="code"
                          name="code"
                          type="text"
                          className="form-control"
                          placeholder="Code here..."
                          value={form.code}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              code: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="version">Standard Version</label>
                        <input
                          id="version"
                          name="version"
                          type="text"
                          className="form-control"
                          placeholder="Version here..."
                          value={form.version}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              version: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="title">Standard Title</label>
                        <input
                          id="title"
                          name="title"
                          type="text"
                          className="form-control"
                          placeholder="Title here..."
                          value={form.title}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              title: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="category">Category</label>
                        <select
                          id="category"
                          name="category"
                          className="form-control aldis-select2"
                          data-placeholder="Select category"
                          data-allow-clear="false"
                          value={form.categoryId}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              categoryId: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        >
                          <option value="">Select category</option>
                          {activeCategories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="effective_date">Effective Date</label>
                        <input
                          id="effective_date"
                          name="effective_date"
                          type="date"
                          className="form-control"
                          placeholder="Effective Date here..."
                          value={form.effectiveDate}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              effectiveDate: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-hover-shine btn btn-secondary"
                    onClick={closeModal}
                    disabled={isBusy}
                  >
                    Close
                  </button>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="btn-hover-shine btn btn-primary"
                  >
                    {isSaving ? "Saving..." : "Save changes"}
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

type StandardTableProps = {
  standards: IsoStandard[];
  categories: IsoCategory[];
};

function StandardTable({ standards, categories }: StandardTableProps) {
  const tableRef = useRef<HTMLTableElement>(null);
  const dataTableRef = useRef<DataTableInstance | null>(null);

  useLayoutEffect(() => {
    let retryCount = 0;
    let retryTimer: number | null = null;
    let isMounted = true;

    function initDataTable() {
      if (!isMounted) {
        return;
      }

      const table = tableRef.current;
      const dataTableWindow = window as DataTableWindow;
      const jq = dataTableWindow.jQuery ?? dataTableWindow.$;

      if (!table) {
        retry();
        return;
      }

      if (!jq || !jq.fn?.dataTable?.isDataTable) {
        retry();
        return;
      }

      if (typeof jq(table).DataTable !== "function") {
        retry();
        return;
      }

      if (jq.fn.dataTable.isDataTable(table)) {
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
      if (retryCount >= 50) {
        console.warn("DataTables gagal di-init: plugin belum tersedia.");
        return;
      }

      retryCount += 1;
      retryTimer = window.setTimeout(initDataTable, 100);
    }

    retryTimer = window.setTimeout(initDataTable, 0);

    return () => {
      isMounted = false;

      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }

      if (dataTableRef.current) {
        dataTableRef.current.destroy();
        dataTableRef.current = null;
      }
    };
  }, []);

  return (
    <table
      ref={tableRef}
      data-datatable="true"
      style={{ width: "100%" }}
      className="table table-hover table-striped table-bordered"
    >
      <thead>
        <tr>
          <th>No</th>
          <th>Code</th>
          <th>Version</th>
          <th>Title</th>
          <th>Category</th>
          <th>Effective Date</th>
          <th className="text-center">Action</th>
        </tr>
      </thead>
      <tbody>
        {standards.map((standard, index) => (
          <tr key={standard.id}>
            <td>{index + 1}</td>
            <td>{standard.code}</td>
            <td>{standard.version}</td>
            <td>{standard.title}</td>
            <td>
              {categories.find(
                (category) => category.id === standard.categoryId,
              )?.name ?? standard.categoryId}
            </td>
            <td>{standard.effectiveDate?.split("T")[0] || "—"}</td>
            <td className="text-center">
              <div className="d-flex justify-content-center align-items-center">
                <button
                  type="button"
                  aria-label={`Edit ${standard.code}`}
                  className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                  disabled
                  title="Edit is not available."
                >
                  <i className="lnr-pencil" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${standard.code}`}
                  className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-danger btn-sm"
                  disabled
                  title="Delete is not available."
                >
                  <i className="lnr-trash" />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
