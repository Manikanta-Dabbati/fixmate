import Workspace from "./Workspace";

export default async function Page({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  return (
    <Workspace
      initialService={params.service || "Puncture assistance"}
      initialSearchParams={params}
    />
  );
}
