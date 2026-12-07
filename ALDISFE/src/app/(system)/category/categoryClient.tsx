"use client";

import UiStandards from "@/components/common/UiStandards";
import { displayTableValue } from "@/lib/ui/presentation";
import { FormEvent, useEffect, useRef, useState } from "react";
import ModalPortal from "@/components/common/ModalPortal";
import {
  getIsoCategoriesApi,
  createIsoCategoryApi,
  updateIsoCategoryApi,
  deleteIsoCategoryApi,
  IsoCategoryItem,
} from "@/lib/api/categoryApi";
import Swal from "@/lib/ui/alerts";

type ModalMode = "add" | "edit" | null;

type CategoryForm = {
  name: string;
};

const emptyForm: CategoryForm = {
  name: "",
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

function CategoryClientContent() {
  const [categories, setCategories] = useState<IsoCategoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CategoryForm>(emptyForm);

  const tableRef = useRef<HTMLTableElement>(null);
  const dataTableRef = useRef<DataTableInstance | null>(null);

  const isModalOpen = modalMode !== null;

  const loadData = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const data = await getIsoCategoriesApi();

      if (dataTableRef.current) {
        try {
          dataTableRef.current.destroy();
        } catch {}
        dataTableRef.current = null;
      }

      setCategories(data.filter((c) => c.isActive));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Unable to load ISO categories.";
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

  function openEditModal(category: IsoCategoryItem) {
    setEditingId(category.id);
    setForm({
      name: category.name,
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
        await createIsoCategoryApi({
          name: form.name.trim(),
        });

        Swal.fire({
          icon: "success",
          text: `Category "${form.name}" was added successfully.`,
          title: "Success",
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false,
          showCancelButton: false,
          showDenyButton: false,
        });
      } else if (modalMode === "edit" && editingId !== null) {
        await updateIsoCategoryApi(editingId, {
          name: form.name.trim(),
        });

        Swal.fire({
          icon: "success",
          text: "The ISO category was updated successfully.",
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

  async function handleDelete(category: IsoCategoryItem) {
    const confirm = await Swal.fire({
      title: "Deactivate ISO Category?",
      text: `Category "${category.name}" will be deactivated.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Deactivate",
      cancelButtonText: "Cancel",
    });

    if (confirm.isConfirmed) {
      try {
        await deleteIsoCategoryApi(category.id);
        Swal.fire({
          icon: "success",
          text: "The category was deactivated successfully.",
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
            : "Unable to deactivate the category.";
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
  }, [categories]);

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-copy-file icon-gradient bg-malibu-beach" />
            </div>

            <div>ISO Category</div>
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
              Add Category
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
              {loading && categories.length === 0 ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                  </div>
                  <p className="mt-2 text-muted">Loading ISO categories...</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table
                    ref={tableRef}
                    data-datatable={categories.length > 0 ? "true" : undefined}
                    style={{ width: "100%" }}
                    className="table table-hover table-striped table-bordered"
                  >
                    <thead>
                      <tr>
                        <th style={{ width: 60 }}>No</th>
                        <th>Category Name</th>
                        <th className="text-center" style={{ width: 120 }}>
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((cat, index) => (
                        <tr key={cat.id}>
                          <td>{displayTableValue(index + 1)}</td>
                          <td>{displayTableValue(cat.name)}</td>
                          <td className="text-center">
                            <div className="d-flex justify-content-center align-items-center">
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                                title="Edit Category"
                                onClick={() => openEditModal(cat)}
                              >
                                <i className="lnr-pencil" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-danger btn-sm"
                                title="Delete Category"
                                onClick={() => handleDelete(cat)}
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
            <div className="modal-dialog aldis-modal-dialog" role="document">
              <form className="modal-content" onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title font-weight-bold">
                    {modalMode === "add"
                      ? "Add ISO Category"
                      : "Edit ISO Category"}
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
                  <div className="form-group">
                    <label htmlFor="name" className="font-weight-semibold">
                      Category Name <span className="text-danger">*</span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      className="form-control"
                      placeholder="Example: Quality Management, Environment, Safety"
                      value={form.name}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          name: event.target.value,
                        }))
                      }
                      required
                    />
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
                      "Save Category"
                    ) : (
                      "Update Category"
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

export default function CategoryClient() {
  return (
    <>
      <UiStandards />
      <CategoryClientContent />
    </>
  );
}
