"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Navbar from "@/components/layouts/Navbar";
import Sidebar from "@/components/layouts/Sidebar";
import Footer from "@/components/layouts/Footer";
import PageBlockLoading from "@/components/common/PageBlockLoading";
import Select2Initializer from "@/components/common/Select2Initializer";
import {
  clearAuthSession,
  getAuthToken,
  getAuthUser,
  getMeApi,
  isAdministrator,
  isAdminOnlyRoute,
  isTokenExpired,
  saveAuthSession,
} from "@/lib/auth";

export default function SystemLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarClosed, setSidebarClosed] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const loadingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const user = getAuthUser();
    if (!token || !user?.id || isTokenExpired(token)) {
      clearAuthSession();
      router.replace("/login");
      return;
    }

    let cancelled = false;
    getMeApi()
      .then((freshUser) => {
        if (cancelled) return;
        saveAuthSession(token, freshUser);
        if (isAdminOnlyRoute(pathname) && !isAdministrator(freshUser)) {
          router.replace("/dashboard");
          return;
        }
        setAuthChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthSession();
        router.replace("/login");
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  useEffect(() => {
    if (loadingTimerRef.current) {
      window.clearTimeout(loadingTimerRef.current);
    }

    loadingTimerRef.current = window.setTimeout(() => {
      setIsPageLoading(true);

      loadingTimerRef.current = window.setTimeout(() => {
        setIsPageLoading(false);
      }, 400);
    }, 0);

    return () => {
      if (loadingTimerRef.current) {
        window.clearTimeout(loadingTimerRef.current);
      }
    };
  }, [pathname]);

  if (!authChecked) {
    return <PageBlockLoading show={true} />;
  }

  return (
    <>
      <Select2Initializer />

      <PageBlockLoading show={isPageLoading} />

      <div
        className={`app-container app-theme-white body-tabs-shadow fixed-header fixed-sidebar ${
          sidebarClosed ? "closed-sidebar" : ""
        }`}
      >
        <Navbar onToggleSidebar={() => setSidebarClosed((prev) => !prev)} />

        <div className="app-main">
          <Sidebar />

          <div className="app-main__outer">
            <div className="app-main__inner">{children}</div>
            <Footer />
          </div>
        </div>
      </div>
    </>
  );
}
