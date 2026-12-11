import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { SettingsForm } from "@/components/SettingsForm";
import { getPrefs } from "@/lib/prefs-server";
import { cleanKey, KEY_COOKIE, maskKey } from "@/lib/userkey";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  const prefs = await getPrefs();
  // Only the last four characters ever go back to the page.
  const ownKey = cleanKey((await cookies()).get(KEY_COOKIE)?.value);

  return (
    <>
      <header className="co-head">
        <span className="kicker">
          <Link href="/dashboard">Dashboard</Link> / Settings
        </span>
        <h1>Settings</h1>
      </header>
      <SettingsForm initial={prefs} signedInName={session.user.name ?? ""} dataKey={ownKey ? maskKey(ownKey) : null} />
      <Disclaimer />
    </>
  );
}
