"use client";

import UiStandards from "@/components/common/UiStandards";
import { displayTableValue, statusBadgeClass } from "@/lib/ui/presentation";
import { FormEvent, useEffect, useRef, useState } from "react";
import ModalPortal from "@/components/common/ModalPortal";

import {
  getUsersApi,
  createUserApi,
  updateUserApi,
  deleteUserApi,
  UserItem,
} from "@/lib/api/userApi";
import { getDepartmentsApi, DepartmentItem } from "@/lib/api/departmentApi";
import Swal from "@/lib/ui/alerts";

type ModalMode = "add" | "edit" | null;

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
  role: "User",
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

function getUserFormError(form: UserForm): string | null {
  const fields: [keyof UserForm, string][] = [
    ["employeeId", "Employee ID"],
    ["fullname", "Full Name"],
    ["nickname", "Nickname"],
    ["email", "Email"],
    ["departmentId", "Department"],
    ["jobLevel", "Job Level"],
    ["jobTitle", "Job Title"],
    ["role", "Role"],
  ];
  for (const [key, label] of fields) {
    if (!form[key].trim()) return `${label} is required.`;
  }
  if (!/^[^\s@]+@[^\s@]+$/.test(form.email.trim())) {
    return "Enter a valid email address.";
  }
  if (
    !Number.isInteger(Number(form.departmentId)) ||
    Number(form.departmentId) <= 0
  )
    return "Select a valid department.";
  if (!["Administrator", "Auditor", "Auditee", "User"].includes(form.role)) {
    return "Select a valid role.";
  }
  return null;
}

function UserClientContent() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<UserForm>(emptyForm);

  const tableRef = useRef<HTMLTableElement>(null);
  const dataTableRef = useRef<DataTableInstance | null>(null);

  const isModalOpen = modalMode !== null;

  const loadData = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const [userData, deptData] = await Promise.all([
        getUsersApi(),
        getDepartmentsApi(),
      ]);

      if (dataTableRef.current) {
        try {
          dataTableRef.current.destroy();
        } catch {}
        dataTableRef.current = null;
      }

      setUsers(userData.filter((u) => u.isActive));
      setDepartments(deptData.filter((d) => d.isActive));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to load data.";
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

  function openEditModal(user: UserItem) {
    setEditingId(user.id);
    setForm({
      employeeId: user.employeeId,
      fullname: user.fullname,
      nickname: user.nickname || "",
      email: user.email,
      departmentId: user.departmentId ? user.departmentId.toString() : "",
      jobLevel: user.jobLevel || "",
      jobTitle: user.jobTitle || "",
      role:
        user.role?.trim().toLowerCase() === "administrator"
          ? "Administrator"
          : "User",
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
    const validationError = getUserFormError(form);
    if (validationError) {
      await Swal.fire({
        icon: "warning",
        title: "Check Required Fields",
        text: validationError,
      });
      return;
    }

    try {
      setSubmitting(true);
      if (modalMode === "add") {
        await createUserApi({
          employeeId: form.employeeId,
          fullname: form.fullname,
          nickname: form.nickname || undefined,
          email: form.email,
          departmentId: form.departmentId ? Number(form.departmentId) : null,
          jobLevel: form.jobLevel || undefined,
          jobTitle: form.jobTitle || undefined,
          role: form.role || undefined,
        });

        Swal.fire({
          icon: "success",
          text: `User ${form.fullname} was created successfully. An email containing the default password (ALDIS#${form.employeeId}) has been sent.`,
          title: "Success",
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false,
          showCancelButton: false,
          showDenyButton: false,
        });
      } else if (modalMode === "edit" && editingId !== null) {
        await updateUserApi(editingId, {
          employeeId: form.employeeId,
          fullname: form.fullname,
          nickname: form.nickname || undefined,
          email: form.email,
          departmentId: form.departmentId ? Number(form.departmentId) : null,
          jobLevel: form.jobLevel || undefined,
          jobTitle: form.jobTitle || undefined,
          role: form.role || undefined,
        });

        Swal.fire({
          icon: "success",
          text: "The user was updated successfully.",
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

  async function handleDelete(user: UserItem) {
    const confirm = await Swal.fire({
      title: "Deactivate User?",
      text: `User "${user.fullname}" (${user.employeeId}) will be deactivated.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Deactivate",
      cancelButtonText: "Cancel",
    });

    if (confirm.isConfirmed) {
      try {
        await deleteUserApi(user.id);
        Swal.fire({
          icon: "success",
          text: "The user was deactivated successfully.",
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
          err instanceof Error ? err.message : "Unable to deactivate the user.";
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
  }, [users]);

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-users icon-gradient bg-malibu-beach" />
            </div>

            <div>User Management</div>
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
              Add User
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
              {loading && users.length === 0 ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                  </div>
                  <p className="mt-2 text-muted">Loading users...</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table
                    ref={tableRef}
                    data-datatable={users.length > 0 ? "true" : undefined}
                    style={{ width: "100%" }}
                    className="table table-hover table-striped table-bordered"
                  >
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>No</th>
                        <th>Employee ID</th>
                        <th>Fullname</th>
                        <th>Nickname</th>
                        <th>Email</th>
                        <th>Department</th>
                        <th>Job Level</th>
                        <th>Job Title</th>
                        <th>Role</th>
                        <th className="text-center" style={{ width: 100 }}>
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user, index) => (
                        <tr key={user.id}>
                          <td>{displayTableValue(index + 1)}</td>
                          <td>{displayTableValue(user.employeeId)}</td>
                          <td>{displayTableValue(user.fullname)}</td>
                          <td>{displayTableValue(user.nickname || "-")}</td>
                          <td>{displayTableValue(user.email)}</td>
                          <td>
                            {displayTableValue(user.departmentName || "-")}
                          </td>
                          <td>{displayTableValue(user.jobLevel || "-")}</td>
                          <td>{displayTableValue(user.jobTitle || "-")}</td>
                          <td>
                            <span
                              className={`badge ${statusBadgeClass(user.role)}`}
                            >
                              {displayTableValue(user.role)}
                            </span>
                          </td>
                          <td className="text-center">
                            <div className="d-flex justify-content-center align-items-center">
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                                title="Edit User"
                                onClick={() => openEditModal(user)}
                              >
                                <i className="lnr-pencil" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-danger btn-sm"
                                title="Delete User"
                                onClick={() => handleDelete(user)}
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
              <form
                className="modal-content"
                onSubmit={handleSubmit}
                noValidate
              >
                <div className="modal-header">
                  <h5 className="modal-title font-weight-bold">
                    {modalMode === "add" ? "Add User" : "Edit User"}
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
                        <label
                          htmlFor="employeeId"
                          className="font-weight-semibold"
                        >
                          Employee ID / NIK{" "}
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          id="employeeId"
                          name="employeeId"
                          type="text"
                          className="form-control"
                          placeholder="Example: 251001740"
                          value={form.employeeId}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              employeeId: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="fullname"
                          className="font-weight-semibold"
                        >
                          Fullname <span className="text-danger">*</span>
                        </label>
                        <input
                          id="fullname"
                          name="fullname"
                          type="text"
                          className="form-control"
                          placeholder="Enter full name..."
                          value={form.fullname}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              fullname: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="nickname"
                          className="font-weight-semibold"
                        >
                          Nickname
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          required
                          id="nickname"
                          name="nickname"
                          type="text"
                          className="form-control"
                          placeholder="Enter nickname..."
                          value={form.nickname}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              nickname: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="email" className="font-weight-semibold">
                          Email <span className="text-danger">*</span>
                        </label>
                        <input
                          id="email"
                          name="email"
                          type="email"
                          className="form-control"
                          placeholder="email@company.com"
                          value={form.email}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              email: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="department"
                          className="font-weight-semibold"
                        >
                          Department
                          <span className="text-danger">*</span>
                        </label>
                        <select
                          required
                          id="department"
                          name="department"
                          className="form-control aldis-select2"
                          data-placeholder="Select Department"
                          data-allow-clear="false"
                          data-hide-search="false"
                          value={form.departmentId}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              departmentId: event.target.value,
                            }))
                          }
                        >
                          <option value="">Select Department</option>
                          {departments.map((dept) => (
                            <option key={dept.id} value={dept.id}>
                              {dept.code} - {dept.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="jobLevel"
                          className="font-weight-semibold"
                        >
                          Job Level
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          required
                          id="jobLevel"
                          name="jobLevel"
                          type="text"
                          className="form-control"
                          placeholder="Example: Staff, Supervisor, Manager"
                          value={form.jobLevel}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              jobLevel: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="jobTitle"
                          className="font-weight-semibold"
                        >
                          Job Title
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          required
                          id="jobTitle"
                          name="jobTitle"
                          type="text"
                          className="form-control"
                          placeholder="Example: Internal Auditor, Developer"
                          value={form.jobTitle}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              jobTitle: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="position-relative form-group">
                        <label htmlFor="role" className="font-weight-semibold">
                          Role <span className="text-danger">*</span>
                        </label>
                        <select
                          data-placeholder="Select Role"
                          data-hide-search="true"
                          data-allow-clear="false"
                          id="role"
                          name="role"
                          className="form-control aldis-select2"
                          value={form.role}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              role: event.target.value,
                            }))
                          }
                          required
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Auditor">Auditor</option>
                          <option value="Auditee">Auditee</option>
                          <option value="User">User</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {modalMode === "add" && (
                    <div className="alert alert-info py-2 small mb-0 mt-2">
                      <i className="pe-7s-info mr-1 font-weight-bold"></i>
                      The default password is generated automatically using the
                      format: <strong>ALDIS#&lt;EmployeeID&gt;</strong> and sent
                      directly to the user&apos;s email.
                    </div>
                  )}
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
                      "Save User"
                    ) : (
                      "Update User"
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

export default function UserClient() {
  return (
    <>
      <UiStandards />
      <UserClientContent />
    </>
  );
}
