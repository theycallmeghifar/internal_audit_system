import type { Metadata } from "next";
import { getActiveIsoCategories } from "@/services/category/category.service";
import type { IsoCategory } from "@/types/category/category.type";
import CategoryClient from "./categoryClient";

export const metadata: Metadata = {
  title: "Category",
};

export default async function CategoryPage() {
  let categories: IsoCategory[];

  try {
    categories = await getActiveIsoCategories(2);
  } catch (error) {
    console.error("Error occured while retriving data:", error);

    return (
      <div className="alert alert-danger" role="alert">
        An error occured.
      </div>
    );
  }

  return <CategoryClient initialCategories={categories} />;
}
