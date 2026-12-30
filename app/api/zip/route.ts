import { getUser } from "@/lib/auth";
import { isStoredPath } from "@/lib/files";
import { getRepo, listFiles, readFile } from "@/lib/github";
import { zip } from "@/lib/zip";

const MAX_FILES = 100;
const MAX_TOTAL = 100 * 1024 * 1024; // the zip is built in memory

export async function GET(request: Request) {
  const fail = (message: string, status: number) => new Response(message, { status });
  const user = await getUser();
  if (!user) return fail("Unauthorized", 401);
  const repo = getRepo(user.id);
  const paths = [...new Set(new URL(request.url).searchParams.getAll("path"))];
  if (!repo || !paths.length || !paths.every(isStoredPath)) return fail("Not found", 404);
  if (paths.length > MAX_FILES) return fail(`Select at most ${MAX_FILES} files.`, 413);

  const sizes = new Map((await listFiles(repo)).map((f) => [f.path, f.size]));
  if (!paths.every((p) => sizes.has(p))) return fail("Not found", 404);
  if (paths.reduce((sum, p) => sum + sizes.get(p)!, 0) > MAX_TOTAL) return fail("Those files are over 100 MB together. Select fewer.", 413);

  const files = [];
  for (const path of paths) {
    const res = await readFile(repo, path);
    if (!res.ok) return fail("Could not read a file. Try again.", 502);
    files.push({ name: path, data: Buffer.from(await res.arrayBuffer()) });
  }
  return new Response(zip(files), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="gitdrive-files.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
