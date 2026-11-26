"use client";

import { useRef, useState } from "react";
import {
  createIsoCategory,
  getActiveIsoCategories,
} from "@/services/category/category.service";
import type {
  CreateIsoCategoryRequest,
  IsoCategory,
} from "@/types/category/category.type";

export function useCategory(initialCategories: IsoCategory[], userId: number) {
  const [categories, setCategories] = useState<IsoCategory[]>(initialCategories);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const savingRef = useRef(false);
  const refreshingRef = useRef(false);

  async function handleCreateCategory(payload: CreateIsoCategoryRequest): Promise<boolean> {
    if (savingRef.current) {
      return false;
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      await createIsoCategory(userId, payload);
      return true;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  async function refreshCategories(): Promise<void> {
    if (refreshingRef.current) {
      return;
    }

    refreshingRef.current = true;
    setIsRefreshing(true);

    try {
      const activeCategories = await getActiveIsoCategories(userId);
      setCategories(activeCategories);
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
  }

  return {
    categories,
    isSaving,
    isRefreshing,
    handleCreateCategory,
    refreshCategories,
  };
}