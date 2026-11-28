import { s } from "@/lib/strings";
import { UploadForm } from "./upload-form";

export default function NewTestCasesPage() {
  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight">{s.tests.upload}</h1>
        <p className="mt-1 text-sm text-muted">{s.tests.uploadHelp}</p>
      </div>
      <UploadForm />
    </>
  );
}
