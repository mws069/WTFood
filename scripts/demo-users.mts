// Creates (or resets) the demo accounts from the brief: one per typical
// profile, onboarded (username, consent, restrictions), normal user role.
// All four share one password, DEMO_PASSWORD from .env.local (never in Git).
// Usage: npm run db:demo-users
import { createClient } from "@supabase/supabase-js";

const DEMO_USERS = [
  { username: "demo.lactose", email: "demo.lactose@wtfood.maximilian-schiller.com", restrictions: ["lactose"] },
  { username: "demo.vegan", email: "demo.vegan@wtfood.maximilian-schiller.com", restrictions: ["vegan"] },
  { username: "demo.halal", email: "demo.halal@wtfood.maximilian-schiller.com", restrictions: ["halal"] },
  { username: "demo.peanut", email: "demo.peanut@wtfood.maximilian-schiller.com", restrictions: ["peanut", "tree_nuts"] },
];

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 10) throw new Error("Set DEMO_PASSWORD (at least 10 characters) in .env.local first.");

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
if (listError) throw listError;

for (const user of DEMO_USERS) {
  const existing = list.users.find((u) => u.email === user.email);
  let id = existing?.id;
  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
    if (error) throw error;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: user.email,
      password,
      email_confirm: true,
      user_metadata: { username: user.username },
    });
    if (error) throw error;
    id = data.user.id;
  }
  const { error } = await admin
    .from("profiles")
    .update({ username: user.username, restrictions: user.restrictions, health_consent_at: new Date().toISOString(), role: "user" })
    .eq("id", id!);
  if (error) throw error;
  console.log(`${existing ? "Reset" : "Created"} ${user.email} (${user.restrictions.join(", ")})`);
}
