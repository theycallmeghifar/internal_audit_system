export type IsoStandard = {
  id: number;
  code: string;
  version: string;
  title: string;
  categoryId: number;
  effectiveDate: string;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
};

export type CreateIsoStandardRequest = {
  code: string;
  version: string;
  title: string;
  categoryId: number;
  effectiveDate: string;
  createdBy?: string | null;
};
