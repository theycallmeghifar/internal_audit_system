"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Swal from "sweetalert2";
import { useDepartment } from "@/hooks/department/use-department";
import type { Department } from "@/types/department/department.type";
import ModalPortal from "@/components/common/ModalPortal";
import type { User } from "@/types/user/user.type";

type DepartmentForm = {
  code: string;
  name: string;
  headUserId: string;
};

const emptyForm: DepartmentForm = {
  code: "",
  name: "",
  headUserId: "",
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

type DepartmentClientProps = {
  initialDepartments: Department[];
  users: User[];
};

export default function DepartmentClient({
  initialDepartments,
  users,
}: DepartmentClientProps) {
  const {
    departments,
    isSaving,
    isRefreshing,
    handleCreateDepartment,
    refreshDepartments,
  } = useDepartment(initialDepartments, 2);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<DepartmentForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const isBusy = isSubmitting || isSaving || isRefreshing;
  const activeUsers = users.filter((user) => user.isActive === true);

  function openAddModal() {
    setForm(emptyForm);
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
    const name = form.name.trim();
    const headValue = form.headUserId.trim();
    const headUserId = headValue === "" ? null : Number(headValue);

    if (!code || !name) {
      setFormError("Department code and name are required.");
      return;
    }

    if (
      headUserId !== null &&
      (!Number.isSafeInteger(headUserId) ||
        !activeUsers.some((user) => user.id === headUserId))
    ) {
      setFormError("Please select an active head user.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      let saved: boolean;

      try {
        saved = await handleCreateDepartment({ code, name, headUserId });
      } catch (error) {
        await Swal.fire({
          icon: "error",
          title: "Failed to save",
          text:
            error instanceof Error
              ? error.message
              : "Failed to save department.",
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
        text: "Department saved successfully.",
        confirmButtonText: "OK",
      });

      try {
        await refreshDepartments();
      } catch (error) {
        await Swal.fire({
          icon: "warning",
          title: "Failed to reload table",
          text:
            error instanceof Error
              ? `Department was saved, but the table could not be reloaded. ${error.message}`
              : "Department was saved, but the table could not be reloaded.",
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
              <i className="pe-7s-network icon-gradient bg-malibu-beach" />
            </div>

            <div>Departments</div>
          </div>
          <div className="page-title-actions">
            <button
              type="button"
              className="mb-2 mr-2 btn-hover-shine btn btn-shadow btn-primary"
              onClick={openAddModal}
              disabled={isBusy}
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
                  <span>Reloading table...</span>
                </div>
              ) : departments.length > 0 ? (
                <DepartmentTable
                  key={JSON.stringify(departments)}
                  departments={departments}
                  users={users}
                />
              ) : (
                <div className="text-center text-muted py-4" role="status">
                  No departments available.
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
            aria-labelledby="department-modal-title"
          >
            <div
              className="modal-dialog aldis-modal-dialog aldis-modal-lg"
              role="document"
            >
              <form className="modal-content" onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 id="department-modal-title" className="modal-title">
                    Add Department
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
                        <label htmlFor="code">Code</label>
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
                        <label htmlFor="name">Name</label>
                        <input
                          id="name"
                          name="name"
                          type="text"
                          className="form-control"
                          placeholder="Name here..."
                          value={form.name}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              name: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="headUserId">
                          Dept. Head (optional)
                        </label>
                        <select
                          id="headUserId"
                          name="headUserId"
                          className="form-control aldis-select2"
                          data-placeholder="Select department head"
                          data-allow-clear="true"
                          value={form.headUserId}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              headUserId: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                        >
                          <option value="">Select department head</option>
                          {activeUsers.map((user) => (
                            <option key={user.id} value={user.id}>
                              {user.fullname}
                            </option>
                          ))}
                        </select>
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

type DepartmentTableProps = {
  departments: Department[];
  users: User[];
};

function DepartmentTable({ departments, users }: DepartmentTableProps) {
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
          <th>Name</th>
          <th>Dept. Head</th>
          <th>Dept. Head Email</th>
          <th className="text-center">Action</th>
        </tr>
      </thead>
      <tbody>
        {departments.map((department, index) => (
          <tr key={department.id}>
            <td>{index + 1}</td>
            <td>{department.code}</td>
            <td>{department.name}</td>
            <td>
              {users.find((user) => user.id === department.headUserId)
                ?.fullname ??
                department.headUserId ??
                "—"}
            </td>
            <td>
              {users.find((user) => user.id === department.headUserId)?.email ||
                "—"}
            </td>
            <td className="text-center">
              <div className="d-flex justify-content-center align-items-center">
                <button
                  type="button"
                  aria-label={`Edit ${department.name}`}
                  className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                  disabled
                  title="Edit is not available."
                >
                  <i className="lnr-pencil" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${department.name}`}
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
