"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import ModalPortal from "@/components/common/ModalPortal";
import { useCategory } from "@/hooks/category/use-category";
import type { IsoCategory } from "@/types/category/category.type";
import Swal from "sweetalert2";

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

type CategoryClientProps = {
  initialCategories: IsoCategory[];
};

export default function CategoryClient({
  initialCategories,
}: CategoryClientProps) {
  const {
    categories,
    isSaving,
    isRefreshing,
    handleCreateCategory,
    refreshCategories,
  } = useCategory(initialCategories, 2);

  const submittingRef = useRef(false);
  const hasCategories = categories.length > 0;
  const [formError, setFormError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");

  function openAddModal() {
    setFormError(null);
    setName("");
    setIsModalOpen(true);
  }

  function closeModal() {
    if (isSaving) {
      return;
    }

    resetModal();
  }

  function resetModal() {
    setFormError(null);
    setIsModalOpen(false);
    setName("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    const trimmedName = name.trim();

    if (!trimmedName) {
      setFormError("Category name is required.");
      return;
    }

    submittingRef.current = true;
    setFormError(null);

    try {
      let saved: boolean;

      try {
        saved = await handleCreateCategory({ name: trimmedName });
      } catch (error) {
        await Swal.fire({
          icon: "error",
          title: "Gagal menyimpan",
          text:
            error instanceof Error
              ? error.message
              : "Terjadi kesalahan saat menyimpan kategori.",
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
        title: "Berhasil",
        text: "Kategori berhasil ditambahkan.",
        confirmButtonText: "OK",
      });

      try {
        await refreshCategories();
      } catch (error) {
        await Swal.fire({
          icon: "warning",
          title: "Tabel gagal dimuat ulang",
          text:
            error instanceof Error
              ? `Kategori sudah tersimpan. ${error.message}`
              : "Kategori sudah tersimpan, tetapi daftar terbaru gagal diambil.",
          confirmButtonText: "OK",
        });
      }
    } finally {
      submittingRef.current = false;
    }
  }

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
              disabled={isSaving}
            >
              <span className="btn-icon-wrapper pr-2 opacity-7">
                <i className="ion-android-add fa-w-20"></i>
              </span>
              Add Data
            </button>
          </div>
        </div>
      </div>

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
                  <span>Memuat ulang tabel...</span>
                </div>
              ) : hasCategories ? (
                <CategoryTable
                  key={JSON.stringify(categories)}
                  categories={categories}
                />
              ) : (
                <div className="text-center text-muted py-4" role="status">
                  Belum ada kategori ISO.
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
            aria-labelledby="category-modal-title"
          >
            <div
              className="modal-dialog aldis-modal-dialog aldis-modal-lg"
              role="document"
            >
              <form className="modal-content" onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 id="category-modal-title" className="modal-title">
                    Add Category
                  </h5>

                  <button
                    type="button"
                    className="close"
                    aria-label="Close"
                    onClick={closeModal}
                    disabled={isSaving}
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
                    <div className="col-md-12">
                      <div className="position-relative form-group">
                        <label htmlFor="name">Category</label>
                        <input
                          id="name"
                          name="name"
                          type="text"
                          className="form-control"
                          placeholder="Category here..."
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          disabled={isSaving}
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
                    disabled={isSaving}
                  >
                    Close
                  </button>

                  <button
                    type="submit"
                    disabled={isSaving || isRefreshing}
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

type CategoryTableProps = {
  categories: IsoCategory[];
};

function CategoryTable({ categories }: CategoryTableProps) {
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
          <th>Category</th>
          <th className="text-center">Action</th>
        </tr>
      </thead>
      <tbody>
        {categories.map((category, index) => (
          <tr key={category.id}>
            <td>{index + 1}</td>
            <td>{category.name}</td>
            <td className="text-center">
              <div className="d-flex justify-content-center align-items-center">
                <button
                  type="button"
                  aria-label={`Edit ${category.name}`}
                  className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                  disabled
                  title="Edit belum tersedia."
                >
                  <i className="lnr-pencil" />
                </button>
                <button
                  type="button"
                  aria-label={`Hapus ${category.name}`}
                  className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-danger btn-sm"
                  disabled
                  title="Hapus belum tersedia."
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
