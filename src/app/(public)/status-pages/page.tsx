import type { Metadata } from "next";
import { ProductPage } from "@/components/landing/ProductPage";
import { publicPageMetadata } from "@/lib/public-metadata";
import { destinations } from "@/lib/site-navigation";

const destination = destinations.statusPages;

export const metadata: Metadata = {
  ...publicPageMetadata(destination.href),
  title: destination.label,
  description: destination.description,
};

export default function Page() {
  return <ProductPage product="statusPages" />;
}
