import "server-only";
import { cookies } from "next/headers";
import { parsePrefs, PREFS_COOKIE, type Prefs } from "./prefs";

export async function getPrefs(): Promise<Prefs> {
  return parsePrefs((await cookies()).get(PREFS_COOKIE)?.value);
}
