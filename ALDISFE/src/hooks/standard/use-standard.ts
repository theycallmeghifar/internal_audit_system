"use client";

import { useRef, useState } from "react";
import {
  createIsoStandard,
  getActiveIsoStandards,
} from "@/services/standard/standard.service";
import type {
  CreateIsoStandardRequest,
  IsoStandard,
} from "@/types/standard/standard.type";

export function useStandard(initialStandards: IsoStandard[], userId: number) {
  const [standards, setStandards] = useState<IsoStandard[]>(initialStandards);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const savingRef = useRef(false);
  const refreshingRef = useRef(false);

  async function handleCreateStandard(
    payload: CreateIsoStandardRequest,
  ): Promise<boolean> {
    if (savingRef.current) {
      return false;
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      await createIsoStandard(userId, payload);
      return true;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  async function refreshStandards(): Promise<void> {
    if (refreshingRef.current) {
      return;
    }

    refreshingRef.current = true;
    setIsRefreshing(true);

    try {
      const activeStandards = await getActiveIsoStandards(userId);
      setStandards(activeStandards);
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
  }

  return {
    standards,
    isSaving,
    isRefreshing,
    handleCreateStandard,
    refreshStandards,
  };
}
