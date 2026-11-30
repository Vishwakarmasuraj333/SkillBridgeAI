import { redirect } from "next/navigation";

export default function ResumesNewRedirectPage() {
  redirect("/dashboard/resume-upload");
}
