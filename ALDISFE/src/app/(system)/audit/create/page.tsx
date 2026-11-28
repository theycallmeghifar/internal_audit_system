import type { Metadata } from "next";
import { Suspense } from "react";
import CreateAuditClient from "./CreateAuditClient";

export const metadata: Metadata = { title: "Create / Edit Audit" };

export default function CreateAuditPage() {
  return (
    <Suspense fallback={<div className="text-center py-5" role="status">Memuat form audit...</div>}>
      <CreateAuditClient />
    </Suspense>
  );
}
