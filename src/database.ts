import { Database } from 'bun:sqlite';
import { join, dirname } from 'path';
import fs from 'fs';
import { User, UserCreateDTO } from './types';
import { APP_CONFIG } from './config';

const dbPath = join(process.cwd(), APP_CONFIG.SQLITE_DB_PATH);
console.log('> DB Path: ', dbPath);

const dir = dirname(dbPath);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

export const db = new Database(dbPath, { create: true, strict: true });

// Initialize database
export const initDb = () => {
  // Enable WAL mode for better concurrent access and crash recovery
  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA synchronous = NORMAL');
  db.run('PRAGMA foreign_keys = ON');
  db.run('PRAGMA busy_timeout = 5000'); // Wait up to 5 seconds on lock
  db.run('PRAGMA cache_size = -2000'); // Uses ~2MB of RAM for caching per worker

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT NOT NULL PRIMARY KEY UNIQUE, 
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
      refreshTokenVersion TEXT,
      resetToken TEXT,
      resetExpiry TEXT
    )
  `);

  db.run('CREATE INDEX IF NOT EXISTS idx_users_id ON users(id)');
};

export const userRepo = {
  getAll: (): User[] => {
    return db.prepare('SELECT * FROM users ORDER BY id DESC').get() as User[];
  },

  getById: (id: string): User => {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User;
  },

  getByEmail: (email: string): User => {
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email) as User;
  },

  create: (id: string, data: UserCreateDTO) => {
    return db.prepare('INSERT INTO users (id, name, email, password) VALUES (?, ?, ?, ?)').run(id, data.name, data.email, data.password);
  },

  update: (id: string, data: UserCreateDTO) => {
    return db
      .prepare(
        `UPDATE users SET name = ?, email = ?, password = ?, resetToken = NULL, resetExpiry = NULL, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`
      )
      .run(data.name, data.email, data.password, id);
  },

  delete: (id: string) => {
    return db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
  },

  updatePassword: (id: string, password: string, refreshTokenVersion: string) => {
    return db
      .prepare(`UPDATE users SET password = ?, refreshTokenVersion = ?, resetToken = NULL, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(password, refreshTokenVersion, id);
  },

  getUserByResetToken: (email: string, resetToken: string, resetExpiry: string) => {
    return db.prepare('SELECT * FROM users WHERE resetToken = ? AND resetExpiry > ? AND email = ?').get(resetToken, resetExpiry, email) as User;
  },

  updateResetToken: (email: string, resetToken: string, resetExpiry: string) => {
    return db
      .prepare(`UPDATE users SET resetToken = ?, resetExpiry = ?, updatedAt = CURRENT_TIMESTAMP WHERE email = ?`)
      .run(resetToken, resetExpiry, email);
  },

  updateRefreshTokerVersion: (id: string, refreshTokenVersion: string | null) => {
    return db.prepare(`UPDATE users SET refreshTokenVersion = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`).run(refreshTokenVersion, id);
  },
};
