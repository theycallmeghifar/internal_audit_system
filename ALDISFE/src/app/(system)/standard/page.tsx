import type { Metadata } from "next";
import StandardClient from "./StandardClient";
import { getActiveIsoStandards } from "@/services/standard/standard.service";
import { getAllIsoCategories } from "@/services/category/category.service";
import type { IsoStandard } from "@/types/standard/standard.type";
import type { IsoCategory } from "@/types/category/category.type";

export const metadata: Metadata = {
  title: "Standard",
};

export default async function StandardPage() {
  let standards: IsoStandard[];
  let categories: IsoCategory[];

  try {
    [standards, categories] = await Promise.all([
      getActiveIsoStandards(2),
      getAllIsoCategories(2),
    ]);
  } catch (error) {
    console.error("Failed to load ISO standards or categories:", error);
    return (
      <div className="alert alert-danger" role="alert">
        Failed to load ISO standards or categories. Please try again.
      </div>
    );
  }

  return (
    <StandardClient initialStandards={standards} categories={categories} />
  );
}
