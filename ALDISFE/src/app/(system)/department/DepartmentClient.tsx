"use client";

import UiStandards from "@/components/common/UiStandards";
import { displayTableValue } from "@/lib/ui/presentation";
import { FormEvent, useEffect, useRef, useState } from "react";
import ModalPortal from "@/components/common/ModalPortal";

import {
  getDepartmentsApi,
  createDepartmentApi,
  updateDepartmentApi,
  deleteDepartmentApi,
  DepartmentItem,
} from "@/lib/api/departmentApi";
import { getUsersApi, UserItem } from "@/lib/api/userApi";
import Swal from "@/lib/ui/alerts";

type ModalMode = "add" | "edit" | null;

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

function DepartmentClientContent() {
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<DepartmentForm>(emptyForm);

  const tableRef = useRef<HTMLTableElement>(null);
  const dataTableRef = useRef<DataTableInstance | null>(null);

  const isModalOpen = modalMode !== null;

  const loadData = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const [deptData, userData] = await Promise.all([
        getDepartmentsApi(),
        getUsersApi(),
      ]);

      if (dataTableRef.current) {
        try {
          dataTableRef.current.destroy();
        } catch {}
        dataTableRef.current = null;
      }

      setDepartments(deptData.filter((d) => d.isActive));
      setUsers(userData.filter((u) => u.isActive));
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

  function openEditModal(dept: DepartmentItem) {
    setEditingId(dept.id);
    setForm({
      code: dept.code,
      name: dept.name,
      headUserId: dept.headUserId ? dept.headUserId.toString() : "",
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
        await createDepartmentApi({
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          headUserId: form.headUserId ? Number(form.headUserId) : null,
        });

        Swal.fire({
          icon: "success",
          text: `Department ${form.code} was added successfully.`,
          title: "Success",
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false,
          showCancelButton: false,
          showDenyButton: false,
        });
      } else if (modalMode === "edit" && editingId !== null) {
        await updateDepartmentApi(editingId, {
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          headUserId: form.headUserId ? Number(form.headUserId) : null,
        });

        Swal.fire({
          icon: "success",
          text: "The department was updated successfully.",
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

  async function handleDelete(dept: DepartmentItem) {
    const confirm = await Swal.fire({
      title: "Deactivate Department?",
      text: `Department "${dept.name}" (${dept.code}) will be deactivated.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Deactivate",
      cancelButtonText: "Cancel",
    });

    if (confirm.isConfirmed) {
      try {
        await deleteDepartmentApi(dept.id);
        Swal.fire({
          icon: "success",
          text: "The department was deactivated successfully.",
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
            : "Unable to deactivate the department.";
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
  }, [departments]);

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-network icon-gradient bg-malibu-beach" />
            </div>

            <div>Department Management</div>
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
              Add Department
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
              {loading && departments.length === 0 ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                  </div>
                  <p className="mt-2 text-muted">Loading departments...</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table
                    ref={tableRef}
                    data-datatable={departments.length > 0 ? "true" : undefined}
                    style={{ width: "100%" }}
                    className="table table-hover table-striped table-bordered"
                  >
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>No</th>
                        <th style={{ width: 120 }}>Code</th>
                        <th>Name</th>
                        <th>Dept. Head</th>
                        <th>Dept. Head Email</th>
                        <th className="text-center" style={{ width: 100 }}>
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {departments.map((dept, index) => (
                        <tr key={dept.id}>
                          <td>{displayTableValue(index + 1)}</td>
                          <td>{displayTableValue(dept.code)}</td>
                          <td>{displayTableValue(dept.name)}</td>
                          <td>{displayTableValue(dept.headUserName || "-")}</td>
                          <td>
                            {displayTableValue(dept.headUserEmail || "-")}
                          </td>
                          <td className="text-center">
                            <div className="d-flex justify-content-center align-items-center">
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-warning btn-sm mr-2"
                                title="Edit Department"
                                onClick={() => openEditModal(dept)}
                              >
                                <i className="lnr-pencil" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon-only btn-hover-shine btn-shadow btn btn-danger btn-sm"
                                title="Delete Department"
                                onClick={() => handleDelete(dept)}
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
                    {modalMode === "add" ? "Add Department" : "Edit Department"}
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
                          Department Code <span className="text-danger">*</span>
                        </label>
                        <input
                          id="code"
                          name="code"
                          type="text"
                          className="form-control"
                          placeholder="Example: TSUP, QA, HRD"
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
                        <label htmlFor="name" className="font-weight-semibold">
                          Department Name <span className="text-danger">*</span>
                        </label>
                        <input
                          id="name"
                          name="name"
                          type="text"
                          className="form-control"
                          placeholder="Example: Plant Technical Support"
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

                    <div className="col-md-12">
                      <div className="position-relative form-group">
                        <label
                          htmlFor="headUserId"
                          className="font-weight-semibold"
                        >
                          Department Head
                        </label>
                        <select
                          id="headUserId"
                          name="headUserId"
                          className="form-control aldis-select2"
                          data-placeholder="Select Department Head (Optional)"
                          data-allow-clear="false"
                          data-hide-search="false"
                          value={form.headUserId}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              headUserId: event.target.value,
                            }))
                          }
                        >
                          <option value="">
                            Select Department Head (Optional)
                          </option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.fullname} - {u.jobTitle?.trim() || "-"}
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
                      "Save Department"
                    ) : (
                      "Update Department"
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

export default function DepartmentClient() {
  return (
    <>
      <UiStandards />
      <DepartmentClientContent />
    </>
  );
}
