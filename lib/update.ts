import "server-only";
import pkg from "@/package.json";
import { isNewer } from "./version";

// Where releases are announced. A fork can point this at its own repository.
const SOURCE = process.env.UPDATE_URL || "https://raw.githubusercontent.com/shahriyar-nabil/gitdrive/main/package.json";

/** The newer published version, or null. Never breaks the page if GitHub cannot be reached. */
export async function availableUpdate(): Promise<string | null> {
  if (process.env.UPDATE_CHECK === "off") return null;
  try {
    const res = await fetch(SOURCE, { next: { revalidate: 6 * 60 * 60 }, signal: AbortSignal.timeout(2000) });
    const { version } = await res.json();
    return /^\d+\.\d+\.\d+$/.test(version) && isNewer(version, pkg.version) ? version : null;
  } catch {
    return null;
  }
}
