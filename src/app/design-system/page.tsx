import { notFound } from "next/navigation";
import Gallery from "./Gallery";

export default function DesignSystem() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Gallery />;
}
