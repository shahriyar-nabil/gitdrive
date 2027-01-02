import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { folderFor, folderPlan, fromTrash, isFolderPath, isStoredPath, newName, previewType, restorePlan, safeName, trashPath } from "../lib/files.ts";
import { datesFromCommits, movedLine } from "../lib/history.ts";
import { zip } from "../lib/zip.ts";
import { matches, ranges } from "../lib/search.ts";
import { INSERT_USER } from "../lib/signup.ts";
import { isNewer } from "../lib/version.ts";
import notes from "../desktop/notes.js";

test("files are sorted into folders", () => {
  assert.equal(folderFor("Report.PDF"), "pdf");
  assert.equal(folderFor("unknown.xyz"), "other");
});

test("requests cannot reach other repository paths", () => {
  for (const path of ["README.md", "pdf/../secret", ".github/workflows/x.yml", "a/.github/x.yml", "pdf//a", "pdf\\a/b", ".trash/1/pdf/a.pdf", "pdf/.."])
    assert.equal(isStoredPath(path), false, path);
  assert.equal(isStoredPath("pdf/a.pdf"), true);
  assert.equal(safeName("../../etc/passwd").includes("/"), false);
});

test("files that can run scripts are never previewed", () => {
  for (const name of ["a.html", "a.svg", "a.xml", "pdf", "a.constructor"]) assert.equal(previewType(name), undefined, name);
  assert.equal(previewType("a.pdf"), "application/pdf");
});

test("search matches every word and merges highlights", () => {
  assert.ok(matches("pdf/Road Law.pdf", ["law", "pdf"]));
  assert.ok(!matches("pdf/a.pdf", ["zzz"]));
  assert.deepEqual(ranges("abcdef", ["bcd", "cd", "f"]), [[1, 4], [5, 6]]);
});

test("only newer versions are announced", () => {
  assert.ok(isNewer("0.1.10", "0.1.9"));
  assert.ok(!isNewer("0.1.0", "0.1.0"));
  assert.ok(!isNewer("0.0.9", "0.1.0"));
});

test("only the first account can be created unless sign-up is open", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL)");
  const add = (id: string, email: string, open: number) => db.prepare(INSERT_USER).run(id, email, "x", open).changes;
  assert.equal(add("1", "a@x.test", 0), 1);
  assert.equal(add("2", "b@x.test", 0), 0);
  assert.equal(add("3", "b@x.test", 1), 1);
  assert.equal(add("4", "b@x.test", 1), 0);
});

test("typed names cannot leave the folder or break a Windows checkout", () => {
  assert.equal(newName("a/b:c?.txt"), "a_b_c_.txt");
  assert.equal(newName("report. "), "report");
  assert.equal(newName("   "), null);
  assert.equal(safeName("what?.pdf"), "what_.pdf");
});

test("upload dates follow renames", () => {
  const dates = datesFromCommits([
    { message: "Upload pdf/a.pdf", date: "3" },
    { message: `Move pdf/b.pdf\n\n${movedLine("pdf/b.pdf", "other/c.pdf")}`, date: "2" },
    { message: `Move pdf/a.pdf\n\n${movedLine("pdf/a.pdf", "pdf/b.pdf")}`, date: "1" },
    { message: "Upload pdf/a.pdf", date: "0" },
  ]);
  assert.deepEqual(dates, { "pdf/a.pdf": "3", "other/c.pdf": "0" });
});

test("the zip lists every file", () => {
  const out = zip([{ name: "pdf/a.pdf", data: Buffer.from("hello") }, { name: "images/é.png", data: Buffer.alloc(0) }]);
  assert.equal(out.readUInt32LE(0), 0x04034b50);
  assert.equal(out.readUInt16LE(out.length - 12), 2);
  assert.equal(out.readUInt32LE(out.readUInt32LE(out.length - 6)), 0x02014b50);
});

test("a deleted file remembers where it was and never restores over a newer one", () => {
  const path = trashPath("school/sem 1/a.pdf", 1000);
  assert.deepEqual(fromTrash(path), { original: "school/sem 1/a.pdf", deletedAt: 1000 });
  for (const bad of ["school/a.pdf", ".trash/x/.github/w.yml", ".trash/x/pdf/../a", ".trash/x/README.md"]) assert.equal(fromTrash(bad), null, bad);
  assert.equal(restorePlan([path], [path])[0].to, "school/sem 1/a.pdf");
  assert.equal(restorePlan([path], [path, "school/sem 1/A.pdf"])[0].to, "school/sem 1/a-2.pdf");
});

test("folder changes stay inside the folder", () => {
  const repo = ["a/.gitkeep", "a/b/x.txt", "a/.env", "ab/y.txt", "c/z.txt"];
  assert.deepEqual(folderPlan(repo, "a", "d").map((c) => c.to), ["d/.gitkeep", "d/b/x.txt", "d/.env"]);
  const removed = folderPlan(repo, "a", null);
  assert.deepEqual(removed.map((c) => c.from), ["a/.gitkeep", "a/b/x.txt"]);
  assert.equal(removed[0].to, null);
  assert.equal(fromTrash(removed[1].to!)!.original, "a/b/x.txt");
  assert.throws(() => folderPlan(repo, "a", "C"), /already exists/);
  assert.throws(() => folderPlan(repo, "gone", "d"), /no longer there/);
  assert.equal(isFolderPath("a/.trash"), false);
});

test("the update window shows only that version's notes, as plain text", () => {
  const log = "# Changelog\r\n## [2.0.0] - x\r\n### Added\r\n- **Big** `thing`.\r\n## [1.0.0]\r\n- Old.";
  assert.deepEqual(notes.notesFor(log, "2.0.0"), [{ title: "Added", items: ["Big thing."] }]);
  assert.deepEqual(notes.notesFor(log, "1.0.0"), [{ title: "Changes", items: ["Old."] }]);
  assert.deepEqual(notes.notesFor(log, "3.0.0"), []);
});
