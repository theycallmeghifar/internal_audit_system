export type IsoCategory = {
  id: number;
  name: string;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
};

export type CreateIsoCategoryRequest = {
  name: string;
  createdBy?: string | null;
};
