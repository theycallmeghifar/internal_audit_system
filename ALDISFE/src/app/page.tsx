"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthUser } from "@/lib/auth";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const user = getAuthUser();
    router.replace(user?.id ? "/dashboard" : "/login");
  }, [router]);

  return (
    <div className="d-flex justify-content-center align-items-center vh-100 text-muted">
      Redirecting...
    </div>
  );
}
