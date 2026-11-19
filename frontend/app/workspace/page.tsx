import Workspace from "./Workspace";

export default async function Page({searchParams}:{searchParams:Promise<{service?:string}>}){
  const {service}=await searchParams;
  return <Workspace initialService={service || "Puncture assistance"}/>;
}
