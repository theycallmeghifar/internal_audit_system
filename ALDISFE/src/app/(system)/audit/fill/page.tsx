import type { Metadata } from "next";
import { Suspense } from "react";
import FillAuditClient from "./filAuditClient";

export const metadata: Metadata = { title: "Fill Audit" };

export default function FillAuditPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5" role="status">
          Memuat audit...
        </div>
      }
    >
      <FillAuditClient />
    </Suspense>
  );
}
