import type { Metadata } from "next";
import { Suspense } from "react";
import ViewSummaryClient from "./viewSummaryClient";

export const metadata: Metadata = {
  title: "Audit Summary",
};

export default function AuditSummaryPage() {
  return (
    <Suspense fallback={<div className="text-center py-5" role="status">Memuat summary audit...</div>}>
      <ViewSummaryClient />
    </Suspense>
  );
}
