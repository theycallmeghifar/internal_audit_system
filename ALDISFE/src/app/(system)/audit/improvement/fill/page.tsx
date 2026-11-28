import type { Metadata } from "next";
import { Suspense } from "react";
import FillImprovementClient from "./filImprovementClient";

export const metadata: Metadata = {
  title: "Fill Improvement",
};

export default function FillImprovementPage() {
  return (
    <Suspense fallback={<div className="text-center py-5" role="status">Memuat improvement audit...</div>}>
      <FillImprovementClient />
    </Suspense>
  );
}
