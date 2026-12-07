"use client";

import Select2Initializer from "@/components/common/Select2Initializer";
import { STATUS_COLORS } from "@/lib/ui/presentation";

export default function UiStandards() {
  return (
    <>
      <Select2Initializer />
      <style>{`
        .table tbody td,
        .table tbody td strong,
        .table tbody td b,
        .table tbody td .badge,
        .table tbody td .font-weight-bold,
        .table tbody td .font-weight-semibold {
          font-weight: 400 !important;
        }
        .aldis-status-badge { color: #fff !important; }
        ${Object.entries(STATUS_COLORS).map(([key, color]) =>
          `.aldis-status-${key} { background-color: ${color} !important; color: #fff !important; }`,
        ).join("\n")}
      `}</style>
    </>
  );
}
