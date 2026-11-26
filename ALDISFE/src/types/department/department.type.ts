export type Department = {
  id: number;
  code: string;
  name: string;
  headUserId: number;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
};

export type CreateDepartmentRequest = {
  code: string;
  name: string;
  headUserId?: number | null;
  createdBy?: string | null;
};
