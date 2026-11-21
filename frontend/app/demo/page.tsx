import { notFound } from "next/navigation";
import { DemoClient } from "./DemoClient";

export default async function DemoPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  // Strict production isolation: demo route is disabled in production
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const params = await searchParams;
  return <DemoClient initialSearchParams={params} />;
}
