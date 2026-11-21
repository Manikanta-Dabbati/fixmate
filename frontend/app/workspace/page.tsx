import Workspace from "./Workspace";

export default async function Page({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  let devFixtures = undefined;
  if (process.env.NODE_ENV !== "production") {
    const { sampleCustomerBoard, sampleTechnicianBoard, sampleAdminBoard } = await import(
      "@/fixtures/sampleData"
    );
    devFixtures = { sampleCustomerBoard, sampleTechnicianBoard, sampleAdminBoard };
  }
  return (
    <Workspace
      initialService={params.service || "Puncture assistance"}
      initialSearchParams={params}
      devFixtures={devFixtures}
    />
  );
}
