import { baseName, folderFor, isFolderPath, isStoredPath, MAX_BYTES, previewType, safeName } from "@/lib/files";
import { getRepo, readFile, uploadFile } from "@/lib/github";
import { getUser } from "@/lib/auth";

const TOO_BIG = `Files must be ${MAX_BYTES / 1024 / 1024} MB or smaller.`;

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const params = new URL(request.url).searchParams;
  const path = params.get("path") ?? "";
  const repo = getRepo(user.id);
  if (!repo || !isStoredPath(path)) return new Response("Not found", { status: 404 });

  const res = await readFile(repo, path);
  if (!res.ok) return new Response("Not found", { status: 404 });

  // Download unless the type is on the preview list: an uploaded HTML or SVG file must not run on this site.
  const type = params.has("preview") ? previewType(path) : undefined;
  return new Response(res.body, {
    headers: {
      "Content-Type": type ?? "application/octet-stream",
      "Content-Disposition": `${type ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(baseName(path)).replace(/'/g, "%27")}`,
      "X-Content-Type-Options": "nosniff",
      // Covers and previews are reused for 5 minutes, to save GitHub requests. Vary keeps them per session.
      "Cache-Control": type ? "private, max-age=300" : "private, no-store",
      Vary: "Cookie",
    },
  });
}

// A route rather than a server action, so the browser can report upload progress.
export async function POST(request: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  // Server actions check the origin themselves; a route handler has to.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || URL.parse(origin)?.host !== host) return fail("Forbidden", 403);

  const user = await getUser();
  if (!user) return fail("Log in again.", 401);
  // Refuse large bodies before reading them. The extra is room for form data.
  const length = Number(request.headers.get("content-length"));
  if (!length || length > MAX_BYTES + 64 * 1024) return fail(TOO_BIG, 413);

  const form = await request.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "");
  if (folder && !isFolderPath(folder)) return fail("Choose a folder.", 400);
  if (!(file instanceof File) || !file.name) return fail("Choose a file first.", 400);
  if (file.size > MAX_BYTES) return fail(TOO_BIG, 413);

  try {
    const repo = getRepo(user.id);
    if (!repo) return fail("Connect GitHub in Settings first.", 400);
    const name = safeName(file.name);
    const path = await uploadFile(repo, folder || folderFor(name), name, Buffer.from(await file.arrayBuffer()));
    return Response.json({ path });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}
