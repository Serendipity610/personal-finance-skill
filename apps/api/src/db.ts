import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ContributionRecord, PortfolioFund } from './types.js';

type PortfolioFundRow = {
  id: number;
  name: string;
  code: string | null;
  target_ratio: number;
  current_invested: number;
  currency: string;
  enabled: number;
};

type ContributionRecordRow = {
  id: number;
  date: string;
  total_amount: number;
  allocations: string;
  note: string | null;
};

let database: DatabaseSync | null = null;
let currentDbPath: string | null = null;

function resolveDbPath() {
  return path.resolve(process.env.DB_FILE || './data/personnal-finance.db');
}

function ensureDatabaseFile(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_funds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT,
      target_ratio REAL NOT NULL,
      current_invested REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CNY',
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS contribution_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      total_amount REAL NOT NULL,
      allocations TEXT NOT NULL,
      note TEXT
    );
  `);
}

function getDb() {
  const filePath = resolveDbPath();
  if (!database || currentDbPath !== filePath) {
    database?.close();
    ensureDatabaseFile(filePath);
    database = new DatabaseSync(filePath);
    currentDbPath = filePath;
    migrate(database);
  }

  return database;
}

function mapFundRow(row: PortfolioFundRow): PortfolioFund {
  return {
    id: row.id,
    name: row.name,
    code: row.code ?? undefined,
    target_ratio: Number(row.target_ratio),
    current_invested: Number(row.current_invested),
    currency: 'CNY',
    enabled: Boolean(row.enabled),
  };
}

function mapContributionRow(row: ContributionRecordRow): ContributionRecord {
  return {
    id: row.id,
    date: row.date,
    total_amount: Number(row.total_amount),
    allocations: JSON.parse(row.allocations) as Record<string, number>,
    note: row.note ?? undefined,
  };
}

export function getAllFunds(): PortfolioFund[] {
  const rows = getDb()
    .prepare('SELECT * FROM portfolio_funds ORDER BY id')
    .all() as PortfolioFundRow[];

  return rows.map(mapFundRow);
}

export function getEnabledFunds(): PortfolioFund[] {
  const rows = getDb()
    .prepare('SELECT * FROM portfolio_funds WHERE enabled = 1 ORDER BY id')
    .all() as PortfolioFundRow[];

  return rows.map(mapFundRow);
}

export function setFunds(funds: PortfolioFund[]): PortfolioFund[] {
  const db = getDb();
  db.exec('BEGIN');

  try {
    db.prepare('DELETE FROM portfolio_funds').run();

    const insert = db.prepare(`
      INSERT INTO portfolio_funds (name, code, target_ratio, current_invested, currency, enabled)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const fund of funds) {
      insert.run(
        fund.name,
        fund.code ?? null,
        fund.target_ratio,
        fund.current_invested,
        fund.currency,
        fund.enabled ? 1 : 0,
      );
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return getAllFunds();
}

export function updateFundCurrentInvested(id: number, newInvested: number) {
  getDb()
    .prepare('UPDATE portfolio_funds SET current_invested = ? WHERE id = ?')
    .run(newInvested, id);
}

export function addContribution(record: ContributionRecord) {
  getDb()
    .prepare(`
      INSERT INTO contribution_records (date, total_amount, allocations, note)
      VALUES (?, ?, ?, ?)
    `)
    .run(
      record.date,
      record.total_amount,
      JSON.stringify(record.allocations),
      record.note ?? null,
    );
}

export function getAllContributions(): ContributionRecord[] {
  const rows = getDb()
    .prepare('SELECT * FROM contribution_records ORDER BY date DESC, id DESC')
    .all() as ContributionRecordRow[];

  return rows.map(mapContributionRow);
}

export function resetDatabase() {
  const db = getDb();
  db.exec(`
    DELETE FROM contribution_records;
    DELETE FROM sqlite_sequence WHERE name IN ('portfolio_funds', 'contribution_records');
    DELETE FROM portfolio_funds;
  `);
}

export function closeDatabase() {
  database?.close();
  database = null;
  currentDbPath = null;
}
