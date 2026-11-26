export type User = {
  id: number;
  employeeId: string;
  fullname: string;
  nickname: string;
  email: string;
  departmentId: number;
  jobLevel: string;
  jobTitle: string;
  role: string;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
};

export type CreateUserRequest = {
  employeeId: string;
  fullname: string;
  nickname: string;
  email: string;
  departmentId: number;
  jobLevel: string;
  jobTitle: string;
  role: string;
  createdBy?: string | null;
};
