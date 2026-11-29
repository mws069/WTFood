import { getCurrentProfile } from "@/lib/profile";
import { s } from "@/lib/strings";
import { DemoCompare } from "./demo-compare";

// Three scans at once; each one is its own request to /api/scan.
export default async function DemoPage() {
  const profile = await getCurrentProfile();
  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight">{s.demo.title}</h1>
        <p className="mt-1 text-sm text-muted">{s.demo.intro}</p>
      </div>
      <DemoCompare defaultRestrictions={profile.restrictions.length ? profile.restrictions : ["vegetarian"]} />
    </>
  );
}
