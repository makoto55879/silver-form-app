// ========================================
// DB操作ユーティリティ
//   - Tauriアプリ（デスクトップ）: SQLite（tauri-plugin-sql）
//   - Webプレビュー（ブラウザ）  : localStorage フォールバック
// ========================================

import type {
  Member,
  MemberFormData,
  UsageHistory,
  Ticket,
  TicketStatus,
  DailySummary,
  UsbExportFile,
  UsbApprovedFile,
} from "./types";

// ----------------------------------------
// Tauri環境判定
// ----------------------------------------
const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// ----------------------------------------
// SQLite接続（Tauriのみ）
// ----------------------------------------
type Row = Record<string, unknown>;

type SqlDatabase = {
  execute: (query: string, bindValues?: unknown[]) => Promise<{ rowsAffected: number; lastInsertId?: number }>;
  select: <T = Row>(query: string, bindValues?: unknown[]) => Promise<T[]>;
};

let _db: SqlDatabase | null = null;

async function getDb(): Promise<SqlDatabase> {
  if (_db) return _db;
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  _db = await Database.load("sqlite:senior_gym.db") as SqlDatabase;
  return _db;
}

// ----------------------------------------
// 初期化（テーブル作成 + 初期データ投入）
// ----------------------------------------
let _initialized = false;

export async function initDb(): Promise<void> {
  if (_initialized) return;
  _initialized = true;

  if (!isTauri) {
    // Webプレビュー版はlocalStorageを使うため初期化不要
    return;
  }

  const db = await getDb();

  // テーブル作成
  await db.execute(`
    CREATE TABLE IF NOT EXISTS members (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      name            TEXT    NOT NULL,
      name_kana       TEXT    NOT NULL,
      birth_date      TEXT    NOT NULL,
      gender          TEXT    NOT NULL,
      residence       TEXT    NOT NULL,
      phone           TEXT    NOT NULL DEFAULT '',
      memo            TEXT    NOT NULL DEFAULT '',
      uses_power_rehab INTEGER NOT NULL DEFAULT 0,
      ticket_count    INTEGER NOT NULL DEFAULT 0,
      created_at      TEXT    NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS usage_history (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id   INTEGER NOT NULL,
      used_at     TEXT    NOT NULL,
      fee         INTEGER NOT NULL DEFAULT 0,
      ticket_used INTEGER NOT NULL DEFAULT 0,
      note        TEXT    NOT NULL DEFAULT ''
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS tickets (
      barcode_id   TEXT    PRIMARY KEY,
      serial_no    INTEGER NOT NULL,
      member_id    INTEGER,
      member_name  TEXT,
      fee_unit     INTEGER NOT NULL DEFAULT 100,
      status       TEXT    NOT NULL DEFAULT 'available',
      issued_at    TEXT,
      used_at      TEXT,
      reviewed_at  TEXT,
      created_at   TEXT    NOT NULL
    )
  `);

  // 初期データ投入（テーブルが空の場合のみ）
  const existing = await db.select<Row>("SELECT COUNT(*) as cnt FROM members");
  if ((existing[0].cnt as number) === 0) {
    await seedInitialData(db);
  }
}

// ----------------------------------------
// 初期データ（seed）
// ----------------------------------------
async function seedInitialData(db: SqlDatabase): Promise<void> {
  // 利用者データ（5名）
  const members = [
    [1, "山田 花子", "やまだ はなこ", "1960-05-15", "female", "in_village",  "0889-24-0001", "膝が悪いため無理のない運動を推奨", 0, 3, "2025/04/01 9:00:00"],
    [2, "鈴木 一郎", "すずき いちろう", "1980-08-20", "male",   "out_of_village", "090-1234-5678", "", 0, 0, "2025/04/10 10:30:00"],
    [3, "田中 幸子", "たなか さちこ", "1955-03-10", "female", "in_village",  "0889-24-0003", "パワーリハビリ参加者", 1, 0, "2025/05/01 9:15:00"],
    [4, "佐藤 健太", "さとう けんた", "2012-11-05", "male",   "in_village",  "0889-24-0004", "中学生。保護者同伴で来館", 0, 0, "2025/06/15 14:00:00"],
    [5, "中村 正男", "なかむら まさお", "1958-07-22", "male",   "in_village",  "0889-24-0005", "", 0, 1, "2025/07/01 11:00:00"],
  ];
  for (const m of members) {
    await db.execute(
      `INSERT INTO members (id, name, name_kana, birth_date, gender, residence, phone, memo, uses_power_rehab, ticket_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      m
    );
  }

  // 利用履歴（2026年3月分・10件）
  const history = [
    [1,  1, "2026/03/03 9:15:00",  100, 0, "都度利用"],
    [2,  1, "2026/03/07 10:00:00", 100, 0, "都度利用"],
    [3,  1, "2026/03/14 9:30:00",  100, 0, "都度利用"],
    [4,  1, "2026/03/21 9:00:00",  100, 0, "都度利用"],
    [5,  2, "2026/03/05 14:00:00", 300, 0, "都度利用"],
    [6,  2, "2026/03/12 15:30:00", 300, 0, "都度利用"],
    [7,  3, "2026/03/06 10:00:00", 0,   0, "パワーリハビリ"],
    [8,  3, "2026/03/13 10:00:00", 0,   0, "パワーリハビリ"],
    [9,  5, "2026/03/10 9:45:00",  100, 0, "都度利用"],
    [10, 5, "2026/03/17 9:30:00",  100, 0, "都度利用"],
  ];
  for (const h of history) {
    await db.execute(
      `INSERT INTO usage_history (id, member_id, used_at, fee, ticket_used, note) VALUES (?, ?, ?, ?, ?, ?)`,
      h
    );
  }

  // 回数券データ（12枚）
  const tickets = [
    ["TEST01", 1,  1, "山田 花子", 100, "pending",   "2026/01/15 9:00:00", "2026/03/03 9:15:00",  null,                  "2026/01/15 9:00:00"],
    ["TEST02", 2,  1, "山田 花子", 100, "pending",   "2026/01/15 9:00:00", "2026/03/07 10:00:00", null,                  "2026/01/15 9:00:00"],
    ["TEST03", 3,  1, "山田 花子", 100, "pending",   "2026/02/01 9:00:00", "2026/03/14 9:30:00",  null,                  "2026/02/01 9:00:00"],
    ["TEST04", 4,  5, "中村 正男", 100, "pending",   "2026/02/15 10:00:00","2026/03/10 9:45:00",  null,                  "2026/02/15 10:00:00"],
    ["TEST05", 5,  5, "中村 正男", 100, "pending",   "2026/02/15 10:00:00","2026/03/17 9:30:00",  null,                  "2026/02/15 10:00:00"],
    ["TEST06", 6,  null, null,     100, "available", null,                  null,                  null,                  "2026/03/01 9:00:00"],
    ["TEST07", 7,  null, null,     200, "available", null,                  null,                  null,                  "2026/03/01 9:00:00"],
    ["TEST08", 8,  null, null,     300, "available", null,                  null,                  null,                  "2026/03/01 9:00:00"],
    ["TEST09", 9,  2, "鈴木 一郎", 200, "reviewing", "2026/01/10 10:00:00","2026/02/05 18:00:00", "2026/03/01 9:00:00",  "2026/01/10 10:00:00"],
    ["TEST10", 10, 2, "鈴木 一郎", 200, "reviewing", "2026/01/10 10:00:00","2026/02/12 18:30:00", "2026/03/01 9:00:00",  "2026/01/10 10:00:00"],
    ["SCAN01", 11, 1, "山田 花子", 100, "issued",    "2026/04/01 9:00:00", null,                  null,                  "2026/04/01 9:00:00"],
    ["SCAN02", 12, null, null,     100, "available", null,                  null,                  null,                  "2026/04/01 9:00:00"],
  ];
  for (const t of tickets) {
    await db.execute(
      `INSERT INTO tickets (barcode_id, serial_no, member_id, member_name, fee_unit, status, issued_at, used_at, reviewed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      t
    );
  }
}

// ========================================
// 共通ヘルパー
// ========================================

function nowStr(): string {
  return new Date().toLocaleString("ja-JP");
}

function generateBarcodeId(existingIds: Set<string>): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let id = "";
  do {
    id = "";
    for (let i = 0; i < 8; i++) {
      id += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (existingIds.has(id));
  return id;
}

// ========================================
// SQLite行データ → 型変換ヘルパー
// ========================================

function rowToMember(row: Row): Member {
  return {
    id:               row.id as number,
    name:             row.name as string,
    name_kana:        row.name_kana as string,
    birth_date:       row.birth_date as string,
    gender:           row.gender as Member["gender"],
    residence:        row.residence as Member["residence"],
    phone:            (row.phone as string) ?? "",
    memo:             (row.memo as string) ?? "",
    uses_power_rehab: Boolean(row.uses_power_rehab),
    ticket_count:     row.ticket_count as number,
    created_at:       row.created_at as string,
  };
}

function rowToTicket(row: Row): Ticket {
  return {
    barcode_id:   row.barcode_id as string,
    serial_no:    row.serial_no as number,
    member_id:    row.member_id as number | null,
    member_name:  row.member_name as string | null,
    fee_unit:     row.fee_unit as 100 | 200 | 300,
    status:       row.status as TicketStatus,
    issued_at:    row.issued_at as string | null,
    used_at:      row.used_at as string | null,
    reviewed_at:  row.reviewed_at as string | null,
    created_at:   row.created_at as string,
  };
}

// ========================================
// localStorage フォールバック（Webプレビュー用）
// ========================================

const MEMBERS_KEY = "senior_gym_members";
const HISTORY_KEY = "senior_gym_history";
const TICKETS_KEY = "senior_gym_tickets";

let memberIdSeq = 1;
let historyIdSeq = 1;
let ticketSerialSeq = 1;

function loadMembers(): Member[] {
  try {
    const raw = localStorage.getItem(MEMBERS_KEY);
    const list: Member[] = raw ? JSON.parse(raw) : [];
    if (list.length > 0) memberIdSeq = Math.max(...list.map((m) => m.id)) + 1;
    return list;
  } catch { return []; }
}
function saveMembers(members: Member[]): void {
  localStorage.setItem(MEMBERS_KEY, JSON.stringify(members));
}
function loadHistory(): UsageHistory[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list: UsageHistory[] = raw ? JSON.parse(raw) : [];
    if (list.length > 0) historyIdSeq = Math.max(...list.map((h) => h.id)) + 1;
    return list;
  } catch { return []; }
}
function saveHistory(history: UsageHistory[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}
function loadTickets(): Ticket[] {
  try {
    const raw = localStorage.getItem(TICKETS_KEY);
    const list: Ticket[] = raw ? JSON.parse(raw) : [];
    if (list.length > 0) ticketSerialSeq = Math.max(...list.map((t) => t.serial_no)) + 1;
    return list;
  } catch { return []; }
}
function saveTickets(tickets: Ticket[]): void {
  localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets));
}

// ========================================
// 利用者管理
// ========================================

/** 全利用者を取得（ふりがな順） */
export async function getAllMembers(): Promise<Member[]> {
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>("SELECT * FROM members ORDER BY name_kana COLLATE NOCASE");
    return rows.map(rowToMember);
  }
  const members = loadMembers();
  return members.sort((a, b) => a.name_kana.localeCompare(b.name_kana, "ja"));
}

/** 名前またはふりがなで部分一致検索 */
export async function searchMembers(query: string): Promise<Member[]> {
  if (isTauri) {
    const db = await getDb();
    const q = `%${query}%`;
    const rows = await db.select<Row>(
      "SELECT * FROM members WHERE name LIKE ? OR name_kana LIKE ? ORDER BY name_kana COLLATE NOCASE",
      [q, q]
    );
    return rows.map(rowToMember);
  }
  const members = loadMembers();
  const q = query.toLowerCase();
  return members
    .filter((m) => m.name.toLowerCase().includes(q) || m.name_kana.toLowerCase().includes(q))
    .sort((a, b) => a.name_kana.localeCompare(b.name_kana, "ja"));
}

/** IDで利用者を取得 */
export async function getMemberById(id: number): Promise<Member | null> {
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>("SELECT * FROM members WHERE id = ?", [id]);
    return rows.length > 0 ? rowToMember(rows[0]) : null;
  }
  const members = loadMembers();
  return members.find((m) => m.id === id) ?? null;
}

/** 利用者を新規登録 */
export async function insertMember(data: MemberFormData): Promise<number> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    const result = await db.execute(
      `INSERT INTO members (name, name_kana, birth_date, gender, residence, phone, memo, uses_power_rehab, ticket_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.name, data.name_kana, data.birth_date, data.gender, data.residence,
       data.phone ?? "", data.memo ?? "", data.uses_power_rehab ? 1 : 0, data.ticket_count ?? 0, now]
    );
    return result.lastInsertId ?? 0;
  }
  const members = loadMembers();
  const newMember: Member = {
    id: memberIdSeq++,
    name: data.name, name_kana: data.name_kana, birth_date: data.birth_date,
    gender: data.gender, residence: data.residence, phone: data.phone ?? "",
    memo: data.memo ?? "", uses_power_rehab: data.uses_power_rehab, ticket_count: data.ticket_count ?? 0,
    created_at: now,
  };
  members.push(newMember);
  saveMembers(members);
  return newMember.id;
}

/** 利用者情報を更新 */
export async function updateMember(id: number, data: Partial<MemberFormData>): Promise<void> {
  if (isTauri) {
    const db = await getDb();
    const fields: string[] = [];
    const values: unknown[] = [];
    if (data.name          !== undefined) { fields.push("name = ?");            values.push(data.name); }
    if (data.name_kana     !== undefined) { fields.push("name_kana = ?");       values.push(data.name_kana); }
    if (data.birth_date    !== undefined) { fields.push("birth_date = ?");      values.push(data.birth_date); }
    if (data.gender        !== undefined) { fields.push("gender = ?");          values.push(data.gender); }
    if (data.residence     !== undefined) { fields.push("residence = ?");       values.push(data.residence); }
    if (data.phone         !== undefined) { fields.push("phone = ?");           values.push(data.phone); }
    if (data.memo          !== undefined) { fields.push("memo = ?");            values.push(data.memo); }
    if (data.uses_power_rehab !== undefined) { fields.push("uses_power_rehab = ?"); values.push(data.uses_power_rehab ? 1 : 0); }
    if (data.ticket_count  !== undefined) { fields.push("ticket_count = ?");   values.push(data.ticket_count); }
    if (fields.length === 0) return;
    values.push(id);
    await db.execute(`UPDATE members SET ${fields.join(", ")} WHERE id = ?`, values);
    return;
  }
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error(`利用者ID ${id} が見つかりません`);
  members[idx] = { ...members[idx], ...data };
  saveMembers(members);
}

/** 利用者を削除（履歴も削除） */
export async function deleteMember(id: number): Promise<void> {
  if (isTauri) {
    const db = await getDb();
    await db.execute("DELETE FROM usage_history WHERE member_id = ?", [id]);
    await db.execute("DELETE FROM members WHERE id = ?", [id]);
    return;
  }
  saveMembers(loadMembers().filter((m) => m.id !== id));
  saveHistory(loadHistory().filter((h) => h.member_id !== id));
}

// ========================================
// チェックイン
// ========================================

/** 都度利用チェックイン */
export async function checkInDrop(memberId: number, fee: number, note = ""): Promise<void> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    await db.execute(
      "INSERT INTO usage_history (member_id, used_at, fee, ticket_used, note) VALUES (?, ?, ?, ?, ?)",
      [memberId, now, fee, 0, note]
    );
    return;
  }
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  const history = loadHistory();
  history.push({ id: historyIdSeq++, member_id: memberId, used_at: now, fee, ticket_used: 0, note });
  saveHistory(history);
}

/** 回数券チェックイン（残枚数から消費） */
export async function checkIn(memberId: number, note = ""): Promise<void> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>("SELECT ticket_count FROM members WHERE id = ?", [memberId]);
    if (rows.length === 0) throw new Error(`利用者ID ${memberId} が見つかりません`);
    if ((rows[0].ticket_count as number) <= 0) throw new Error("回数券の残枚数がありません");
    await db.execute("UPDATE members SET ticket_count = ticket_count - 1 WHERE id = ?", [memberId]);
    await db.execute(
      "INSERT INTO usage_history (member_id, used_at, fee, ticket_used, note) VALUES (?, ?, ?, ?, ?)",
      [memberId, now, 0, 1, note]
    );
    return;
  }
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  if (members[idx].ticket_count <= 0) throw new Error("回数券の残枚数がありません");
  members[idx].ticket_count -= 1;
  saveMembers(members);
  const history = loadHistory();
  history.push({ id: historyIdSeq++, member_id: memberId, used_at: now, fee: 0, ticket_used: 1, note });
  saveHistory(history);
}

/** 回数券を追加 */
export async function addTickets(memberId: number, count: number): Promise<void> {
  if (isTauri) {
    const db = await getDb();
    await db.execute("UPDATE members SET ticket_count = ticket_count + ? WHERE id = ?", [count, memberId]);
    return;
  }
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  members[idx].ticket_count += count;
  saveMembers(members);
}

/** 利用履歴を取得（直近20件） */
export async function getUsageHistory(memberId: number): Promise<UsageHistory[]> {
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>(
      "SELECT * FROM usage_history WHERE member_id = ? ORDER BY used_at DESC LIMIT 20",
      [memberId]
    );
    return rows.map((r) => ({
      id:          r.id as number,
      member_id:   r.member_id as number,
      used_at:     r.used_at as string,
      fee:         r.fee as number,
      ticket_used: r.ticket_used as number,
      note:        r.note as string,
    }));
  }
  return loadHistory()
    .filter((h) => h.member_id === memberId)
    .sort((a, b) => b.used_at.localeCompare(a.used_at))
    .slice(0, 20);
}

// ========================================
// 回数券発行
// ========================================

/** 回数券を発行する */
export async function issueTicket(
  memberId: number,
  count: number,
  totalFee: number,
  feeUnit: 100 | 200 | 300 = 100
): Promise<{ barcodeIds: string[] }> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    const memberRows = await db.select<Row>("SELECT name FROM members WHERE id = ?", [memberId]);
    if (memberRows.length === 0) throw new Error(`利用者ID ${memberId} が見つかりません`);
    const memberName = memberRows[0].name as string;

    const existingRows = await db.select<Row>("SELECT barcode_id FROM tickets");
    const existingIds = new Set(existingRows.map((r) => r.barcode_id as string));
    const newBarcodeIds: string[] = [];

    for (let i = 0; i < count; i++) {
      const barcodeId = generateBarcodeId(existingIds);
      existingIds.add(barcodeId);
      newBarcodeIds.push(barcodeId);
      const maxRow = await db.select<Row>("SELECT MAX(serial_no) as max_serial FROM tickets");
      const nextSerial = ((maxRow[0].max_serial as number | null) ?? 0) + 1;
      await db.execute(
        `INSERT INTO tickets (barcode_id, serial_no, member_id, member_name, fee_unit, status, issued_at, used_at, reviewed_at, created_at)
         VALUES (?, ?, ?, ?, ?, 'issued', ?, NULL, NULL, ?)`,
        [barcodeId, nextSerial, memberId, memberName, feeUnit, now, now]
      );
    }
    await db.execute("UPDATE members SET ticket_count = ticket_count + ? WHERE id = ?", [count, memberId]);
    await db.execute(
      "INSERT INTO usage_history (member_id, used_at, fee, ticket_used, note) VALUES (?, ?, ?, ?, ?)",
      [memberId, now, totalFee, -count, `回数券発行 ${count}枚（バーコード: ${newBarcodeIds.join(", ")}）`]
    );
    return { barcodeIds: newBarcodeIds };
  }

  // localStorage版
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  const memberName = members[idx].name;
  members[idx].ticket_count += count;
  saveMembers(members);

  const tickets = loadTickets();
  const existingIds = new Set(tickets.map((t) => t.barcode_id));
  const newBarcodeIds: string[] = [];
  for (let i = 0; i < count; i++) {
    const barcodeId = generateBarcodeId(existingIds);
    existingIds.add(barcodeId);
    newBarcodeIds.push(barcodeId);
    tickets.push({
      barcode_id: barcodeId, serial_no: ticketSerialSeq++, member_id: memberId,
      member_name: memberName, fee_unit: feeUnit, status: "issued",
      issued_at: now, used_at: null, reviewed_at: null, created_at: now,
    });
  }
  saveTickets(tickets);
  const history = loadHistory();
  history.push({
    id: historyIdSeq++, member_id: memberId, used_at: now, fee: totalFee,
    ticket_used: -count, note: `回数券発行 ${count}枚（バーコード: ${newBarcodeIds.join(", ")}）`,
  });
  saveHistory(history);
  return { barcodeIds: newBarcodeIds };
}

// ========================================
// 回数券管理
// ========================================

/** 回数券を一括登録する（印刷前に呼び出す） */
export async function registerTicketsBatch(
  feeUnit: 100 | 200 | 300,
  count: number
): Promise<Ticket[]> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    const existingRows = await db.select<Row>("SELECT barcode_id FROM tickets");
    const existingIds = new Set(existingRows.map((r) => r.barcode_id as string));
    const newTickets: Ticket[] = [];

    for (let i = 0; i < count; i++) {
      const barcodeId = generateBarcodeId(existingIds);
      existingIds.add(barcodeId);
      const maxRow = await db.select<Row>("SELECT MAX(serial_no) as max_serial FROM tickets");
      const nextSerial = ((maxRow[0].max_serial as number | null) ?? 0) + 1;
      await db.execute(
        `INSERT INTO tickets (barcode_id, serial_no, member_id, member_name, fee_unit, status, issued_at, used_at, reviewed_at, created_at)
         VALUES (?, ?, NULL, NULL, ?, 'available', NULL, NULL, NULL, ?)`,
        [barcodeId, nextSerial, feeUnit, now]
      );
      newTickets.push({
        barcode_id: barcodeId, serial_no: nextSerial, member_id: null, member_name: null,
        fee_unit: feeUnit, status: "available", issued_at: null, used_at: null, reviewed_at: null, created_at: now,
      });
    }
    return newTickets;
  }

  // localStorage版
  const tickets = loadTickets();
  const existingIds = new Set(tickets.map((t) => t.barcode_id));
  const newTickets: Ticket[] = [];
  for (let i = 0; i < count; i++) {
    const barcodeId = generateBarcodeId(existingIds);
    existingIds.add(barcodeId);
    const ticket: Ticket = {
      barcode_id: barcodeId, serial_no: ticketSerialSeq++, member_id: null, member_name: null,
      fee_unit: feeUnit, status: "available", issued_at: null, used_at: null, reviewed_at: null, created_at: now,
    };
    newTickets.push(ticket);
    tickets.push(ticket);
  }
  saveTickets(tickets);
  return newTickets;
}

/** 全回数券を取得 */
export async function getAllTickets(): Promise<Ticket[]> {
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>("SELECT * FROM tickets ORDER BY serial_no DESC");
    return rows.map(rowToTicket);
  }
  return loadTickets().sort((a, b) => b.serial_no - a.serial_no);
}

/** ステータスで回数券を絞り込み取得 */
export async function getTicketsByStatus(status: TicketStatus | "all"): Promise<Ticket[]> {
  if (isTauri) {
    const db = await getDb();
    if (status === "all") {
      const rows = await db.select<Row>("SELECT * FROM tickets ORDER BY serial_no DESC");
      return rows.map(rowToTicket);
    }
    const rows = await db.select<Row>("SELECT * FROM tickets WHERE status = ? ORDER BY serial_no DESC", [status]);
    return rows.map(rowToTicket);
  }
  const tickets = loadTickets();
  if (status === "all") return tickets.sort((a, b) => b.serial_no - a.serial_no);
  return tickets.filter((t) => t.status === status).sort((a, b) => b.serial_no - a.serial_no);
}

/** バーコードIDで回数券を1件取得 */
export async function getTicketByBarcode(barcodeId: string): Promise<Ticket | null> {
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>("SELECT * FROM tickets WHERE barcode_id = ?", [barcodeId]);
    return rows.length > 0 ? rowToTicket(rows[0]) : null;
  }
  const tickets = loadTickets();
  return tickets.find((t) => t.barcode_id === barcodeId) ?? null;
}

/** 回数券のステータスを更新 */
export async function updateTicketStatus(barcodeId: string, status: TicketStatus): Promise<void> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    if (status === "reviewing") {
      await db.execute("UPDATE tickets SET status = ?, reviewed_at = ? WHERE barcode_id = ?", [status, now, barcodeId]);
    } else {
      await db.execute("UPDATE tickets SET status = ? WHERE barcode_id = ?", [status, barcodeId]);
    }
    return;
  }
  const tickets = loadTickets();
  const idx = tickets.findIndex((t) => t.barcode_id === barcodeId);
  if (idx === -1) throw new Error(`バーコード ${barcodeId} が見つかりません`);
  tickets[idx].status = status;
  if (status === "reviewing") tickets[idx].reviewed_at = now;
  saveTickets(tickets);
}

/** バーコードスキャンでチェックインする（issued → pending） */
export async function checkInByBarcode(
  barcodeId: string,
  memberId: number,
  memberName: string
): Promise<Ticket> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>("SELECT * FROM tickets WHERE barcode_id = ?", [barcodeId]);
    if (rows.length === 0) throw new Error(`バーコード「${barcodeId}」は登録されていません`);
    const ticket = rowToTicket(rows[0]);
    if (ticket.status !== "issued") {
      const statusLabel: Record<string, string> = {
        available: "払い出し可能（未払い出し）",
        pending:   "回収済み（使用済み）",
        reviewing: "承認待ち（処理中）",
      };
      throw new Error(`この回数券は使用できません（現在のステータス：${statusLabel[ticket.status] ?? ticket.status}）`);
    }
    await db.execute(
      "UPDATE tickets SET status = 'pending', member_id = ?, member_name = ?, used_at = ? WHERE barcode_id = ?",
      [memberId, memberName, now, barcodeId]
    );
    await db.execute("UPDATE members SET ticket_count = MAX(0, ticket_count - 1) WHERE id = ?", [memberId]);
    await db.execute(
      "INSERT INTO usage_history (member_id, used_at, fee, ticket_used, note) VALUES (?, ?, ?, ?, ?)",
      [memberId, now, 0, 1, `回数券チェックイン（バーコード: ${barcodeId}）`]
    );
    const updated = await db.select<Row>("SELECT * FROM tickets WHERE barcode_id = ?", [barcodeId]);
    return rowToTicket(updated[0]);
  }

  // localStorage版
  const tickets = loadTickets();
  const idx = tickets.findIndex((t) => t.barcode_id === barcodeId);
  if (idx === -1) throw new Error(`バーコード「${barcodeId}」は登録されていません`);
  const ticket = tickets[idx];
  if (ticket.status !== "issued") {
    const statusLabel: Record<string, string> = {
      available: "払い出し可能（未払い出し）",
      pending:   "回収済み（使用済み）",
      reviewing: "承認待ち（処理中）",
    };
    throw new Error(`この回数券は使用できません（現在のステータス：${statusLabel[ticket.status] ?? ticket.status}）`);
  }
  tickets[idx].status = "pending";
  tickets[idx].member_id = memberId;
  tickets[idx].member_name = memberName;
  tickets[idx].used_at = now;
  saveTickets(tickets);
  const members = loadMembers();
  const memberIdx = members.findIndex((m) => m.id === memberId);
  if (memberIdx !== -1) {
    members[memberIdx].ticket_count = Math.max(0, members[memberIdx].ticket_count - 1);
    saveMembers(members);
  }
  const history = loadHistory();
  history.push({ id: historyIdSeq++, member_id: memberId, used_at: now, fee: 0, ticket_used: 1, note: `回数券チェックイン（バーコード: ${barcodeId}）` });
  saveHistory(history);
  return tickets[idx];
}

/** 複数回数券のステータスを一括更新 */
export async function updateTicketStatusBatch(barcodeIds: string[], status: TicketStatus): Promise<void> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    for (const id of barcodeIds) {
      if (status === "reviewing") {
        await db.execute("UPDATE tickets SET status = ?, reviewed_at = ? WHERE barcode_id = ?", [status, now, id]);
      } else {
        await db.execute("UPDATE tickets SET status = ? WHERE barcode_id = ?", [status, id]);
      }
    }
    return;
  }
  const tickets = loadTickets();
  for (const id of barcodeIds) {
    const idx = tickets.findIndex((t) => t.barcode_id === id);
    if (idx !== -1) {
      tickets[idx].status = status;
      if (status === "reviewing") tickets[idx].reviewed_at = now;
    }
  }
  saveTickets(tickets);
}

// ========================================
// 月次集計
// ========================================

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 月別集計データを取得する */
export async function getMonthlySummary(year: number, month: number): Promise<DailySummary[]> {
  const startStr = `${year}/${String(month).padStart(2, "0")}/01`;
  const endDate = new Date(year, month, 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;
  const daysInMonth = new Date(year, month, 0).getDate();

  let monthHistory: UsageHistory[] = [];
  let memberMap: Map<number, Member> = new Map();

  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>(
      "SELECT * FROM usage_history WHERE used_at >= ? AND used_at < ? AND ticket_used >= 0",
      [startStr, endStr]
    );
    monthHistory = rows.map((r) => ({
      id:          r.id as number,
      member_id:   r.member_id as number,
      used_at:     r.used_at as string,
      fee:         r.fee as number,
      ticket_used: r.ticket_used as number,
      note:        r.note as string,
    }));
    const memberRows = await db.select<Row>("SELECT * FROM members");
    memberMap = new Map(memberRows.map(rowToMember).map((m) => [m.id, m]));
  } else {
    const history = loadHistory();
    monthHistory = history.filter((h) => h.used_at >= startStr && h.used_at < endStr && h.ticket_used >= 0);
    const members = loadMembers();
    memberMap = new Map(members.map((m) => [m.id, m]));
  }

  const summaries: DailySummary[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
    const dayHistory = monthHistory.filter((h) => h.used_at.startsWith(dayStr));

    const summary: DailySummary = {
      day, weekday: WEEKDAYS[new Date(year, month - 1, day).getDay()],
      totalVisitors: 0, freeVisitors: 0,
      inSeniorDrop: 0, inJuniorDrop: 0, inSeniorTicket: 0, inJuniorTicket: 0,
      outSeniorDrop: 0, outJuniorDrop: 0, outSeniorTicket: 0, outJuniorTicket: 0,
      totalFee: 0,
    };

    for (const h of dayHistory) {
      if (h.ticket_used < 0) continue;
      const member = memberMap.get(h.member_id);
      if (!member) continue;
      summary.totalVisitors++;
      summary.totalFee += h.fee;
      if (h.fee === 0 && h.ticket_used === 0) summary.freeVisitors++;
    }
    summaries.push(summary);
  }
  return summaries;
}

/** 月別集計サマリー */
export async function getMonthlyOverview(year: number, month: number): Promise<{
  activeDays: number;
  totalVisitors: number;
  totalFee: number;
  reviewingTickets: number;
}> {
  const summaries = await getMonthlySummary(year, month);
  const startStr = `${year}/${String(month).padStart(2, "0")}/01`;
  const endDate = new Date(year, month, 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  let reviewingCount = 0;
  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>(
      "SELECT COUNT(*) as cnt FROM tickets WHERE status = 'reviewing' AND used_at >= ? AND used_at < ?",
      [startStr, endStr]
    );
    reviewingCount = rows[0].cnt as number;
  } else {
    const tickets = loadTickets();
    reviewingCount = tickets.filter(
      (t) => t.status === "reviewing" && t.used_at && t.used_at >= startStr && t.used_at < endStr
    ).length;
  }

  return {
    activeDays: summaries.filter((s) => s.totalVisitors > 0).length,
    totalVisitors: summaries.reduce((sum, s) => sum + s.totalVisitors, 0),
    totalFee: summaries.reduce((sum, s) => sum + s.totalFee, 0),
    reviewingTickets: reviewingCount,
  };
}

// ========================================
// USB連携
// ========================================

/** USB出力用JSONを生成する */
export async function generateUsbExport(targetMonth: string): Promise<UsbExportFile> {
  const [year, month] = targetMonth.split("-");
  const startStr = `${year}/${month}/01`;
  const endDate = new Date(parseInt(year), parseInt(month), 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  if (isTauri) {
    const db = await getDb();
    const rows = await db.select<Row>(
      "SELECT * FROM tickets WHERE status = 'pending' AND used_at >= ? AND used_at < ?",
      [startStr, endStr]
    );
    const memberRows = await db.select<Row>("SELECT * FROM members");
    const memberMap = new Map(memberRows.map(rowToMember).map((m) => [m.id, m]));
    return {
      format_version: "1.0",
      exported_at: new Date().toISOString(),
      target_month: targetMonth,
      source_app: "shakyou",
      tickets: rows.map(rowToTicket).map((t) => ({
        barcode_id: t.barcode_id, serial_no: t.serial_no,
        member_name: t.member_id ? (memberMap.get(t.member_id)?.name ?? "不明") : "不明",
        fee_unit: t.fee_unit, used_at: t.used_at ?? "",
      })),
    };
  }

  const tickets = loadTickets();
  const members = loadMembers();
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const targetTickets = tickets.filter(
    (t) => t.status === "pending" && t.used_at && t.used_at >= startStr && t.used_at < endStr
  );
  return {
    format_version: "1.0",
    exported_at: new Date().toISOString(),
    target_month: targetMonth,
    source_app: "shakyou",
    tickets: targetTickets.map((t) => ({
      barcode_id: t.barcode_id, serial_no: t.serial_no,
      member_name: t.member_id ? (memberMap.get(t.member_id)?.name ?? "不明") : "不明",
      fee_unit: t.fee_unit, used_at: t.used_at ?? "",
    })),
  };
}

/** USB取込：承認済みJSONを読み込んでステータスを更新する */
export async function importUsbApproved(data: UsbApprovedFile): Promise<number> {
  const now = nowStr();
  if (isTauri) {
    const db = await getDb();
    let updatedCount = 0;
    for (const id of data.approved_barcode_ids) {
      const rows = await db.select<Row>("SELECT status FROM tickets WHERE barcode_id = ?", [id]);
      if (rows.length > 0 && rows[0].status === "reviewing") {
        await db.execute("UPDATE tickets SET status = 'available', reviewed_at = ? WHERE barcode_id = ?", [now, id]);
        updatedCount++;
      }
    }
    return updatedCount;
  }
  const tickets = loadTickets();
  let updatedCount = 0;
  for (const id of data.approved_barcode_ids) {
    const idx = tickets.findIndex((t) => t.barcode_id === id);
    if (idx !== -1 && tickets[idx].status === "reviewing") {
      tickets[idx].status = "available";
      tickets[idx].reviewed_at = now;
      updatedCount++;
    }
  }
  saveTickets(tickets);
  return updatedCount;
}

/** 対象月のpending回数券をreviewing状態に更新 */
export async function markTicketsAsReviewing(targetMonth: string): Promise<number> {
  const [year, month] = targetMonth.split("-");
  const startStr = `${year}/${month}/01`;
  const endDate = new Date(parseInt(year), parseInt(month), 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  if (isTauri) {
    const db = await getDb();
    const result = await db.execute(
      "UPDATE tickets SET status = 'reviewing' WHERE status = 'pending' AND used_at >= ? AND used_at < ?",
      [startStr, endStr]
    );
    return result.rowsAffected;
  }
  const tickets = loadTickets();
  let count = 0;
  for (const t of tickets) {
    if (t.status === "pending" && t.used_at && t.used_at >= startStr && t.used_at < endStr) {
      t.status = "reviewing";
      count++;
    }
  }
  saveTickets(tickets);
  return count;
}
