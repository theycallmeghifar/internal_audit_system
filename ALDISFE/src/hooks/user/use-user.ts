"use client";

import { useRef, useState } from "react";
import {
  createUser,
  getActiveUsers,
} from "@/services/user/user.service";
import type {
  CreateUserRequest,
  User,
} from "@/types/user/user.type";

export function useUser(
  initialUsers: User[],
  userId: number,
) {
  const [users, setUsers] =
    useState<User[]>(initialUsers);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const savingRef = useRef(false);
  const refreshingRef = useRef(false);

  async function handleCreateUser(
    payload: CreateUserRequest,
  ): Promise<boolean> {
    if (savingRef.current) {
      return false;
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      await createUser(userId, payload);
      return true;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  async function refreshUsers(): Promise<void> {
    if (refreshingRef.current) {
      return;
    }

    refreshingRef.current = true;
    setIsRefreshing(true);

    try {
      const activeUsers = await getActiveUsers(userId);
      setUsers(activeUsers);
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
  }

  return {
    users,
    isSaving,
    isRefreshing,
    handleCreateUser,
    refreshUsers,
  };
}
