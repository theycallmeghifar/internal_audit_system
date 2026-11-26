import type { Metadata } from "next";
import UserClient from "./UserClient";
import { getActiveUsers } from "@/services/user/user.service";
import { getAllDepartments } from "@/services/department/department.service";
import type { User } from "@/types/user/user.type";
import type { Department } from "@/types/department/department.type";

export const metadata: Metadata = {
  title: "User",
};

export default async function UserPage() {
  let users: User[];
  let departments: Department[];

  try {
    [users, departments] = await Promise.all([
      getActiveUsers(2),
      getAllDepartments(2),
    ]);
  } catch (error) {
    console.error("Failed to load users or departments:", error);
    return (
      <div className="alert alert-danger" role="alert">
        Failed to load users or departments. Please try again.
      </div>
    );
  }

  return <UserClient initialUsers={users} departments={departments} />;
}
