import { redirect } from "next/navigation";

export default function ReportMappingRedirect() {
  redirect("/accounts/reports/financial/reports");
}
