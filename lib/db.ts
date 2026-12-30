import "server-only";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), "data");

let database: DatabaseSync | undefined;

// Opened on first use, so building the app does not create a database.
export function db() {
  if (database) return database;
  mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  database = new DatabaseSync(join(DATA_DIR, "gitdrive.db"));
  database.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS github_connections (
      user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      owner TEXT NOT NULL,
      repo TEXT NOT NULL,
      token_encrypted TEXT NOT NULL
    );
  `);
  return database;
}
