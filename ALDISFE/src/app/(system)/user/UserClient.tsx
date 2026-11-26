"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Swal from "sweetalert2";
import { useUser } from "@/hooks/user/use-user";
import type { CreateUserRequest, User } from "@/types/user/user.type";
import type { Department } from "@/types/department/department.type";
import ModalPortal from "@/components/common/ModalPortal";

type UserForm = {
  employeeId: string;
  fullname: string;
  nickname: string;
  email: string;
  departmentId: string;
  jobLevel: string;
  jobTitle: string;
  role: string;
};

const emptyForm: UserForm = {
  employeeId: "",
  fullname: "",
  nickname: "",
  email: "",
  departmentId: "",
  jobLevel: "",
  jobTitle: "",
  role: "",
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

type UserClientProps = {
  initialUsers: User[];
  departments: Department[];
};

export default function UserClient({
  initialUsers,
  departments,
}: UserClientProps) {
  const { users, isSaving, isRefreshing, handleCreateUser, refreshUsers } =
    useUser(initialUsers, 2);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<UserForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const isBusy = isSubmitting || isSaving || isRefreshing;
  const activeDepartments = departments.filter(
    (department) => department.isActive === true,
  );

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

    const payload: CreateUserRequest = {
      employeeId: form.employeeId.trim(),
      fullname: form.fullname.trim(),
      nickname: form.nickname.trim(),
      email: form.email.trim(),
      departmentId: Number(form.departmentId),
      jobLevel: form.jobLevel.trim(),
      jobTitle: form.jobTitle.trim(),
      role: form.role,
    };

    if (
      !payload.employeeId ||
      !payload.fullname ||
      !payload.nickname ||
      !payload.email ||
      !payload.jobLevel ||
      !payload.jobTitle
    ) {
      setFormError("Please complete all required fields.");
      return;
    }

    if (
      !Number.isSafeInteger(payload.departmentId) ||
      !activeDepartments.some(
        (department) => department.id === payload.departmentId,
      )
    ) {
      setFormError("Please select an active department.");
      return;
    }

    if (payload.role !== "administrator" && payload.role !== "user") {
      setFormError("Please select a role.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      let saved: boolean;

      try {
        saved = await handleCreateUser(payload);
      } catch (error) {
        await Swal.fire({
          icon: "error",
          title: "Failed to save",
          text: error instanceof Error ? error.message : "Failed to save user.",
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
        text: "User saved successfully.",
        confirmButtonText: "OK",
      });

      try {
        await refreshUsers();
      } catch (error) {
        await Swal.fire({
          icon: "warning",
          title: "Failed to reload table",
          text:
            error instanceof Error
              ? `User was saved, but the table could not be reloaded. ${error.message}`
              : "User was saved, but the table could not be reloaded.",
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
              <i className="pe-7s-users icon-gradient bg-malibu-beach" />
            </div>

            <div>User</div>
          </div>
          <div className="page-title-actions">
            <button
              type="button"
              className="mb-2 mr-2 btn-hover-shine btn btn-shadow btn-primary"
              onClick={openAddModal}
              disabled={isBusy || activeDepartments.length === 0}
            >
              <span className="btn-icon-wrapper pr-2 opacity-7">
                <i className="ion-android-add fa-w-20"></i>
              </span>
              Add Data
            </button>
          </div>
        </div>
      </div>

      {activeDepartments.length === 0 && (
        <div className="alert alert-info" role="status">
          Add an active department before creating a user.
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
              ) : users.length > 0 ? (
                <UserTable
                  key={JSON.stringify(users)}
                  users={users}
                  departments={departments}
                />
              ) : (
                <div className="text-center text-muted py-4" role="status">
                  No users available.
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
            aria-labelledby="user-modal-title"
          >
            <div
              className="modal-dialog aldis-modal-dialog aldis-modal-lg"
              role="document"
            >
              <form className="modal-content" onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 id="user-modal-title" className="modal-title">
                    Add User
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
                        <label htmlFor="employeeId">Employee ID</label>
                        <input
                          id="employeeId"
                          name="employeeId"
                          type="text"
                          className="form-control"
                          placeholder="Employee ID here..."
                          value={form.employeeId}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              employeeId: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="fullname">Fullname</label>
                        <input
                          id="fullname"
                          name="fullname"
                          type="text"
                          className="form-control"
                          placeholder="Fullname here..."
                          value={form.fullname}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              fullname: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="nickname">Nickname</label>
                        <input
                          id="nickname"
                          name="nickname"
                          type="text"
                          className="form-control"
                          placeholder="Nickname here..."
                          value={form.nickname}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              nickname: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="email">Email</label>
                        <input
                          id="email"
                          name="email"
                          type="email"
                          className="form-control"
                          placeholder="Email here..."
                          value={form.email}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              email: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="department">Department</label>
                        <select
                          id="department"
                          name="department"
                          className="form-control aldis-select2"
                          data-placeholder="Select department"
                          data-allow-clear="false"
                          value={form.departmentId}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              departmentId: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        >
                          <option value="">Select department</option>
                          {activeDepartments.map((department) => (
                            <option key={department.id} value={department.id}>
                              {department.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="jobLevel">Job Level</label>
                        <input
                          id="jobLevel"
                          name="jobLevel"
                          type="text"
                          className="form-control"
                          placeholder="Job level here..."
                          value={form.jobLevel}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              jobLevel: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="jobTitle">Job Title</label>
                        <input
                          id="jobTitle"
                          name="jobTitle"
                          type="text"
                          className="form-control"
                          placeholder="Job title here..."
                          value={form.jobTitle}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              jobTitle: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        />
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="role">Role</label>
                        <select
                          id="role"
                          name="role"
                          className="form-control"
                          data-placeholder="Select role"
                          value={form.role}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              role: event.target.value,
                            }))
                          }
                          disabled={isBusy}
                          required
                        >
                          <option value="">Select role</option>
                          <option value="administrator">Administrator</option>
                          <option value="user">User</option>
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

type UserTableProps = {
  users: User[];
  departments: Department[];
};

function UserTable({ users, departments }: UserTableProps) {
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
          <th>Employee ID</th>
          <th>Fullname</th>
          <th>Nickname</th>
          <th>Email</th>
          <th>Department</th>
          <th>Job Level</th>
          <th>Job Title</th>
          <th>Role</th>
          <th className="text-center">Action</th>
        </tr>
      </thead>
      <tbody>
        {users.map((user, index) => (
          <tr key={user.id}>
            <td>{index + 1}</td>
            <td>{user.employeeId}</td>
            <td>{user.fullname}</td>
            <td>{user.nickname}</td>
            <td>{user.email}</td>
            <td>
              {departments.find(
                (department) => department.id === user.departmentId,
              )?.name ?? user.departmentId}
            </td>
            <td>{user.jobLevel}</td>
            <td>{user.jobTitle}</td>
            <td>{user.role}</td>
            <td className="text-center">
              <div className="d-flex justify-content-center align-items-center">
                <button
                  type="button"
                  aria-label={`Edit ${user.fullname}`}
                  className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                  disabled
                  title="Edit is not available."
                >
                  <i className="lnr-pencil" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${user.fullname}`}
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
