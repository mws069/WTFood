import { s } from "@/lib/strings";
import { StudyFlow } from "./study-flow";

export const metadata = { title: `${s.study.title} · ${s.appName}` };

// Public: anyone with the link can take part, logged in or not.
export default function StudyPage() {
  return (
    <main className="flex flex-col gap-4 px-4 pb-10 pt-6">
      <StudyFlow />
    </main>
  );
}
