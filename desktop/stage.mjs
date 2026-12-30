// Builds the app and collects only what the server needs, so the installer stays small.
import { execSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(import.meta.dirname, "server");
const built = join(root, ".next", "standalone");

rmSync(join(root, ".next", "standalone"), { recursive: true, force: true });
execSync("npm run build", { cwd: root, stdio: "inherit", env: { ...process.env, STANDALONE: "1" } });

rmSync(out, { recursive: true, force: true });
// Named one by one: tracing can also pick up data/ or .env files, which must never ship.
for (const part of ["server.js", "package.json", "node_modules", ".next"]) cpSync(join(built, part), join(out, part), { recursive: true });
cpSync(join(root, ".next", "static"), join(out, ".next", "static"), { recursive: true });
// The traced copy may include local data; do not leave it lying around.
rmSync(built, { recursive: true, force: true });
