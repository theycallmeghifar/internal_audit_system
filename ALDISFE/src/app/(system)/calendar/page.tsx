import type { Metadata } from "next";
import CalendarClient from "./calendarClient";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return <CalendarClient />;
}
