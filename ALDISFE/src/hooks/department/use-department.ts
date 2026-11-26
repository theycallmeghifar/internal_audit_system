"use client";

import { useRef, useState } from "react";
import {
  createDepartment,
  getActiveDepartments,
} from "@/services/department/department.service";
import type {
  CreateDepartmentRequest,
  Department,
} from "@/types/department/department.type";

export function useDepartment(
  initialDepartments: Department[],
  userId: number,
) {
  const [departments, setDepartments] =
    useState<Department[]>(initialDepartments);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const savingRef = useRef(false);
  const refreshingRef = useRef(false);

  async function handleCreateDepartment(
    payload: CreateDepartmentRequest,
  ): Promise<boolean> {
    if (savingRef.current) {
      return false;
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      await createDepartment(userId, payload);
      return true;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  async function refreshDepartments(): Promise<void> {
    if (refreshingRef.current) {
      return;
    }

    refreshingRef.current = true;
    setIsRefreshing(true);

    try {
      const activeDepartments = await getActiveDepartments(userId);
      setDepartments(activeDepartments);
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
  }

  return {
    departments,
    isSaving,
    isRefreshing,
    handleCreateDepartment,
    refreshDepartments,
  };
}
