import type { Metadata } from "next";
import { Suspense } from "react";
import ReviewImprovementClient from "./reviewImprovementClient";

export const metadata: Metadata = {
  title: "Review Improvement",
};

export default function ReviewImprovementPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-5" role="status">
          Memuat review improvement...
        </div>
      }
    >
      <ReviewImprovementClient />
    </Suspense>
  );
}
