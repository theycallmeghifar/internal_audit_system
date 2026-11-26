export type Log = {
  id: number;
  userId: number;
  activity: string;
  logDatetime: string;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
};

export type CreateLogRequest = {
  userId: number;
  activity: string;
  logDatetime: string;
  createdBy?: string | null;
};
