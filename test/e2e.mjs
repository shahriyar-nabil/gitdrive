// Drives the built app in Chrome against a fake GitHub: sign-up, log-in and uploads. Run `npm run build` first.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const temp = mkdtempSync(join(tmpdir(), "gitdrive-e2e-"));
const chromePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path));
assert.ok(chromePath, "Chrome was not found. Set CHROME_PATH.");

// The fake repository: path -> content.
const files = new Map();
let busyOnce = true;
const github = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  let body = "";
  for await (const chunk of req) body += chunk;
  const reply = (code, data = {}) => res.writeHead(code, { "content-type": "application/json" }).end(JSON.stringify(data));
  if (req.headers.authorization?.includes("bad-token")) return reply(401);
  // The git data API, which moves and trashes files in one commit. A blob's sha is its content.
  if (url.endsWith("/git/ref/heads/main")) return reply(200, { object: { sha: "head" } });
  if (url.endsWith("/git/commits/head")) return reply(200, { tree: { sha: "base" } });
  if (url.endsWith("/git/trees/base")) return reply(200, { tree: [...files].map(([p, c]) => ({ path: p, sha: c, mode: "100644" })) });
  if (url.endsWith("/git/trees") && req.method === "POST") {
    const { tree } = JSON.parse(body);
    for (const entry of tree) if (entry.sha === null) files.delete(entry.path);
    for (const entry of tree) if (entry.sha !== null) files.set(entry.path, entry.sha);
    return reply(201, { sha: "next" });
  }
  if (url.endsWith("/git/commits") && req.method === "POST") return reply(201, { sha: "commit" });
  if (url.endsWith("/git/refs/heads/main")) return reply(200);
  const path = url.split("/contents/")[1];
  if (path && req.method === "PUT") {
    if (busyOnce) return (busyOnce = false), reply(409);
    if (files.has(path)) return reply(422);
    files.set(path, Buffer.from(JSON.parse(body).content, "base64").toString());
    return reply(201);
  }
  if (path) return files.has(path) ? res.writeHead(200).end(files.get(path)) : reply(404);
  if (url.endsWith("/git/trees/HEAD")) {
    const folders = new Set([...files.keys()].flatMap((p) => p.split("/").slice(0, -1).map((_, i, all) => all.slice(0, i + 1).join("/"))));
    return reply(200, { tree: [...[...folders].map((p) => ({ path: p, type: "tree" })), ...[...files].map(([p, c]) => ({ path: p, size: c.length, type: "blob" }))] });
  }
  if (url.endsWith("/commits")) return reply(200, []);
  reply(200, { private: true, permissions: { push: true }, default_branch: "main" });
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(what, check) {
  for (let i = 0; i < 100; i++) {
    const value = await check().catch(() => false);
    if (value) return value;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

const listen = (server) => new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
const freePort = async () => {
  const probe = createServer();
  const port = await listen(probe);
  probe.close();
  return port;
};

const apiPort = await listen(github);
const appPort = await freePort();
const debugPort = await freePort();
const app = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "start", "-p", String(appPort), "-H", "127.0.0.1"], {
  cwd: root,
  env: { ...process.env, DATA_DIR: join(temp, "data"), GITHUB_API_URL: `http://127.0.0.1:${apiPort}`, UPDATE_CHECK: "off", ALLOW_SIGNUP: "", ENCRYPTION_KEY: randomBytes(32).toString("base64") },
  stdio: "ignore",
});
const chrome = spawn(chromePath, ["--headless=new", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${join(temp, "chrome")}`, "--no-first-run", ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });

try {
  const origin = `http://localhost:${appPort}`;
  await until("the app", async () => (await fetch(`http://127.0.0.1:${appPort}/login`)).ok);
  const target = await until("Chrome", async () => (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === "page"));
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  let id = 0;
  const waiting = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    waiting.get(message.id)?.(message);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
  const sees = (text) => until(`"${text}"`, () => run(`document.body.innerText.includes(${JSON.stringify(text)})`));
  const go = async (path) => {
    await send("Page.navigate", { url: origin + path });
    await until(path, () => run(`document.readyState === "complete" && location.pathname === ${JSON.stringify(path.split("?")[0])}`));
    await sleep(700); // let React attach
  };
  const submit = async (values) => {
    for (const [field, value] of Object.entries(values)) {
      await run(`document.getElementById(${JSON.stringify(field)}).focus(); document.getElementById(${JSON.stringify(field)}).select()`);
      await send("Input.insertText", { text: value });
    }
    await run(`document.activeElement.form.querySelector("button[type=submit]").click()`);
  };
  const upload = (name, content) =>
    run(`(async () => { const data = new FormData(); data.set("file", new File([${JSON.stringify(content)}], ${JSON.stringify(name)})); const res = await fetch("/api/file", { method: "POST", body: data }); return { status: res.status, ...(await res.json()) }; })()`);
  const email = "test@example.com";
  const password = randomBytes(12).toString("hex");

  await go("/login?mode=signup");
  await submit({ email, password });
  await sees("Connect your private GitHub repository");
  console.log("ok - the first account can sign up");

  await go("/dashboard/settings");
  await submit({ repository: "demo/files", token: "bad-token" });
  await sees("GitHub rejected the token");
  await submit({ repository: "demo/files", token: "good-token" });
  await sees("Disconnect"); // the page switches to the connected view
  console.log("ok - only a working token connects");

  assert.equal((await upload("notes.txt", "first")).path, "documents/notes.txt");
  const second = await upload("notes.txt", "second");
  assert.match(second.path, /^documents\/notes-\w+\.txt$/);
  assert.equal(files.get("documents/notes.txt"), "first");
  assert.equal((await upload("a:b?.txt", "x")).path, "documents/a_b_.txt");
  assert.equal((await upload("big.bin", "x".repeat(51 * 1024 * 1024))).status, 413);
  assert.equal((await upload("large.bin", "x".repeat(20 * 1024 * 1024))).path, "other/large.bin");
  console.log("ok - uploads keep their name, never overwrite and have a size limit");

  await go("/dashboard");
  await sees("notes.txt");
  assert.equal(await run(`fetch("/api/file?path=documents%2Fnotes.txt").then((r) => r.text())`), "first");
  console.log("ok - an uploaded file is listed and downloads");

  const click = (label) =>
    until(`button "${label}"`, () => run(`(() => { const b = [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent.trim()) === ${JSON.stringify(label)}); b?.click(); return !!b; })()`));
  const has = (path) => until(path, async () => [...files.keys()].some((p) => p === path || p.endsWith("/" + path)));
  await click("New folder");
  await until("the dialog", () => run(`!!document.querySelector("[role=alertdialog] input")`));
  await run(`document.querySelector("[role=alertdialog] input").focus()`);
  await send("Input.insertText", { text: "school" });
  await click("Create");
  await has("school/.gitkeep");
  assert.equal(await run(`(async () => { const data = new FormData(); data.set("file", new File(["hw"], "hw.txt")); data.set("folder", "school"); return (await (await fetch("/api/file", { method: "POST", body: data })).json()).path; })()`), "school/hw.txt");
  await go("/dashboard?folder=school");
  await sees("hw.txt");
  await run(`document.querySelector('input[aria-label="Select all"]').click()`);
  await click("Delete");
  await click("Move to Trash");
  await until("the file in the trash", async () => !files.has("school/hw.txt") && [...files.keys()].some((p) => /^\.trash\/\w+\/school\/hw\.txt$/.test(p)));
  await go("/dashboard/trash");
  await sees("school/hw.txt");
  await click("Restore");
  await has("school/hw.txt");
  await sees("Trash is empty.");
  console.log("ok - a folder can be made and filled, and a deleted file comes back from the trash");

  // Drag the file onto the "pdf" folder card.
  await go("/dashboard");
  await sees("hw.txt");
  await run(`(async () => {
    const data = new DataTransfer();
    const row = [...document.querySelectorAll("tr[draggable]")].find((r) => r.textContent.includes("hw.txt"));
    const card = [...document.querySelectorAll("button")].find((b) => b.textContent.startsWith("documents"));
    row.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: data }));
    await new Promise((r) => setTimeout(r, 200));
    card.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: data }));
    card.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
  })()`);
  await until("the moved file", async () => files.has("documents/hw.txt") && !files.has("school/hw.txt"));
  await sees("Moved hw.txt to documents.");
  console.log("ok - a file dragged onto a folder moves there");

  await go("/dashboard/profile");
  await submit({ name: "Test Person" });
  await sees("Saved.");
  await go("/dashboard");
  await sees("Welcome, Test Person");
  console.log("ok - the profile name is saved and shown");

  await send("Network.clearBrowserCookies");
  assert.equal((await upload("late.txt", "x")).status, 401);
  await go("/login");
  assert.equal(await run(`document.body.innerText.includes("No account? Sign up")`), false);
  await submit({ email, password: "not-the-password" });
  await sees("Wrong email or password.");
  await submit({ email, password });
  await sees("My uploads");
  console.log("ok - signed out requests are refused, and only the right password logs in");
  socket.close();
} finally {
  app.kill();
  chrome.kill();
  github.close();
  await sleep(1000);
  rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
