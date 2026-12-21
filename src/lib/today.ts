import "server-only";
import { cacheLife } from "next/cache";
import { dateKeyIST } from "./daily";

/** Today's date in IST, cached briefly so pages can be prerendered and refreshed. */
export async function todayKey(): Promise<string> {
  "use cache";
  cacheLife("minutes");
  return dateKeyIST(new Date());
}
