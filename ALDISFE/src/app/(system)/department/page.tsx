import type { Metadata } from "next";
import DepartmentClient from "./DepartmentClient";
import { getActiveDepartments } from "@/services/department/department.service";
import { getAllIsoUsers } from "@/services/user/user.service";
import type { User } from "@/types/user/user.type";
import type { Department } from "@/types/department/department.type";

export const metadata: Metadata = {
  title: "Department",
};

export default async function DepartmentPage() {
  let departments: Department[];
  let users: User[];

  try {
    [departments, users] = await Promise.all([
      getActiveDepartments(2),
      getAllIsoUsers(2),
    ]);
  } catch (error) {
    console.error("Failed to load departments or users:", error);
    return (
      <div className="alert alert-danger" role="alert">
        Failed to load departments or users. Please try again.
      </div>
    );
  }

  return <DepartmentClient initialDepartments={departments} users={users} />;
}
