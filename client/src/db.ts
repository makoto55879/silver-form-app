// ========================================
// DB操作ユーティリティ（localStorage版）
// Webプレビュー用：TauriアプリではSQLiteを使用
// ========================================

import type { Member, MemberFormData, UsageHistory, Ticket, TicketStatus, DailySummary, UsbExportFile, UsbApprovedFile } from "./types";

const MEMBERS_KEY = "senior_gym_members";
const HISTORY_KEY  = "senior_gym_history";
let memberIdSeq = 1;
let historyIdSeq = 1;

// --- 内部ヘルパー ---

function loadMembers(): Member[] {
  try {
    const raw = localStorage.getItem(MEMBERS_KEY);
    const list: Member[] = raw ? JSON.parse(raw) : [];
    if (list.length > 0) {
      memberIdSeq = Math.max(...list.map((m) => m.id)) + 1;
    }
    return list;
  } catch {
    return [];
  }
}

function saveMembers(members: Member[]): void {
  localStorage.setItem(MEMBERS_KEY, JSON.stringify(members));
}

function loadHistory(): UsageHistory[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list: UsageHistory[] = raw ? JSON.parse(raw) : [];
    if (list.length > 0) {
      historyIdSeq = Math.max(...list.map((h) => h.id)) + 1;
    }
    return list;
  } catch {
    return [];
  }
}

function saveHistory(history: UsageHistory[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function nowStr(): string {
  return new Date().toLocaleString("ja-JP");
}

// --- 公開API ---

/** 全利用者を取得（ふりがな順） */
export async function getAllMembers(): Promise<Member[]> {
  const members = loadMembers();
  return members.sort((a, b) => a.name_kana.localeCompare(b.name_kana, "ja"));
}

/** 名前またはふりがなで部分一致検索 */
export async function searchMembers(query: string): Promise<Member[]> {
  const members = loadMembers();
  const q = query.toLowerCase();
  return members
    .filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.name_kana.toLowerCase().includes(q)
    )
    .sort((a, b) => a.name_kana.localeCompare(b.name_kana, "ja"));
}

/** IDで利用者を取得 */
export async function getMemberById(id: number): Promise<Member | null> {
  const members = loadMembers();
  return members.find((m) => m.id === id) ?? null;
}

/** 利用者を新規登録 */
export async function insertMember(data: MemberFormData): Promise<number> {
  const members = loadMembers();
  const newMember: Member = {
    id: memberIdSeq++,
    name:             data.name,
    name_kana:        data.name_kana,
    birth_date:       data.birth_date,
    gender:           data.gender,
    residence:        data.residence,
    phone:            data.phone,
    memo:             data.memo,
    uses_power_rehab: data.uses_power_rehab,
    ticket_count:     data.ticket_count,
    created_at:       nowStr(),
  };
  members.push(newMember);
  saveMembers(members);
  return newMember.id;
}

/** 利用者情報を更新 */
export async function updateMember(
  id: number,
  data: Partial<MemberFormData>
): Promise<void> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error(`利用者ID ${id} が見つかりません`);
  members[idx] = { ...members[idx], ...data };
  saveMembers(members);
}

/** 利用者を削除（履歴も削除） */
export async function deleteMember(id: number): Promise<void> {
  const members = loadMembers().filter((m) => m.id !== id);
  saveMembers(members);
  const history = loadHistory().filter((h) => h.member_id !== id);
  saveHistory(history);
}

/**
 * 都度利用チェックイン（料金を記録）
 * @param memberId 利用者ID
 * @param fee      利用料金（円）
 * @param note     備考
 */
export async function checkInDrop(
  memberId: number,
  fee: number,
  note = ""
): Promise<void> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  // 都度利用は回数券を消費しない
  saveMembers(members);

  const history = loadHistory();
  history.push({
    id:          historyIdSeq++,
    member_id:   memberId,
    used_at:     nowStr(),
    fee,
    ticket_used: 0,
    note,
  });
  saveHistory(history);
}

/** 回数券チェックイン（将来の回数券機能用） */
export async function checkIn(memberId: number, note = ""): Promise<void> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  if (members[idx].ticket_count <= 0) {
    throw new Error("回数券の残枚数がありません");
  }
  members[idx].ticket_count -= 1;
  saveMembers(members);

  const history = loadHistory();
  history.push({
    id:          historyIdSeq++,
    member_id:   memberId,
    used_at:     nowStr(),
    fee:         0,
    ticket_used: 1,
    note,
  });
  saveHistory(history);
}

/** 回数券を追加 */
export async function addTickets(memberId: number, count: number): Promise<void> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  members[idx].ticket_count += count;
  saveMembers(members);
}

/**
 * 回数券を発行する（枚数追加・料金記録・回数券テーブル登録）
 * @param memberId  利用者ID
 * @param count     発行枚数
 * @param totalFee  合計金額（円）
 * @param feeUnit   1枚あたりの料金単位（デフォルト100円）
 * @returns 発行したバーコードID一覧
 */
export async function issueTicket(
  memberId: number,
  count: number,
  totalFee: number,
  feeUnit: 100 | 200 | 300 = 100
): Promise<{ barcodeIds: string[] }> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  const memberName = members[idx].name;
  // 回数券枚数を加算
  members[idx].ticket_count += count;
  saveMembers(members);

  // 回数券テーブルに登録（issued ステータスで発行）
  const tickets = loadTickets();
  const existingIds = new Set(tickets.map((t) => t.barcode_id));
  const newBarcodeIds: string[] = [];
  for (let i = 0; i < count; i++) {
    const barcodeId = generateBarcodeId(existingIds);
    existingIds.add(barcodeId);
    newBarcodeIds.push(barcodeId);
    tickets.push({
      barcode_id:  barcodeId,
      serial_no:   ticketSerialSeq++,
      member_id:   memberId,
      member_name: memberName,
      fee_unit:    feeUnit,
      status:      "issued",
      issued_at:   nowStr(),
      used_at:     null,
      reviewed_at: null,
      created_at:  nowStr(),
    });
  }
  saveTickets(tickets);

  // 発行記録を履歴に保存（購入の記録としてfeeを記録、ticket_usedは負値で発行枚数を表現）
  const history = loadHistory();
  history.push({
    id:          historyIdSeq++,
    member_id:   memberId,
    used_at:     nowStr(),
    fee:         totalFee,
    ticket_used: -count, // 負値で「発行」を表現（正値は「消費」）
    note:        `回数券発行 ${count}枚（バーコード: ${newBarcodeIds.join(', ')}）`,
  });
  saveHistory(history);
  return { barcodeIds: newBarcodeIds };
}

/** 利用履歴を取得（直近20件） */
export async function getUsageHistory(memberId: number): Promise<UsageHistory[]> {
  return loadHistory()
    .filter((h) => h.member_id === memberId)
    .sort((a, b) => b.used_at.localeCompare(a.used_at))
    .slice(0, 20);
}

// ========================================
// 回数券管理（Webプレビュー用モック）
// ========================================

const TICKETS_KEY = "senior_gym_tickets";
let ticketSerialSeq = 1;

function loadTickets(): Ticket[] {
  try {
    const raw = localStorage.getItem(TICKETS_KEY);
    const list: Ticket[] = raw ? JSON.parse(raw) : [];
    if (list.length > 0) {
      ticketSerialSeq = Math.max(...list.map((t) => t.serial_no)) + 1;
    }
    return list;
  } catch {
    return [];
  }
}

function saveTickets(tickets: Ticket[]): void {
  localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets));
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

/** 回数券を一括登録する（印刷前に呼び出す） */
export async function registerTicketsBatch(
  feeUnit: 100 | 200 | 300,
  count: number
): Promise<Ticket[]> {
  const tickets = loadTickets();
  const existingIds = new Set(tickets.map((t) => t.barcode_id));
  const newTickets: Ticket[] = [];

  for (let i = 0; i < count; i++) {
    const barcodeId = generateBarcodeId(existingIds);
    existingIds.add(barcodeId);
    const ticket: Ticket = {
      barcode_id: barcodeId,
      serial_no: ticketSerialSeq++,
      member_id: null,
      member_name: null,
      fee_unit: feeUnit,
      status: "available",
      issued_at: null,
      used_at: null,
      reviewed_at: null,
      created_at: nowStr(),
    };
    newTickets.push(ticket);
    tickets.push(ticket);
  }

  saveTickets(tickets);
  return newTickets;
}

/** 全回数券を取得 */
export async function getAllTickets(): Promise<Ticket[]> {
  return loadTickets().sort((a, b) => b.serial_no - a.serial_no);
}

/** ステータスで回数券を絞り込み取得 */
export async function getTicketsByStatus(status: TicketStatus | "all"): Promise<Ticket[]> {
  const tickets = loadTickets();
  if (status === "all") return tickets.sort((a, b) => b.serial_no - a.serial_no);
  return tickets.filter((t) => t.status === status).sort((a, b) => b.serial_no - a.serial_no);
}

/** バーコードIDで回数券を1件取得 */
export async function getTicketByBarcode(barcodeId: string): Promise<Ticket | null> {
  const tickets = loadTickets();
  return tickets.find((t) => t.barcode_id === barcodeId) ?? null;
}

/** 回数券のステータスを更新 */
export async function updateTicketStatus(
  barcodeId: string,
  status: TicketStatus
): Promise<void> {
  const tickets = loadTickets();
  const idx = tickets.findIndex((t) => t.barcode_id === barcodeId);
  if (idx === -1) throw new Error(`バーコード ${barcodeId} が見つかりません`);
  tickets[idx].status = status;
  if (status === "reviewing") tickets[idx].reviewed_at = nowStr();
  saveTickets(tickets);
}

/**
 * バーコードスキャンでチェックインする
 * issued（住民保持中）→ pending（回収済み）に遷移
 * @returns チェックインした回数券情報
 * @throws バーコードが未登録・チェックイン不可ステータスの場合
 */
export async function checkInByBarcode(
  barcodeId: string,
  memberId: number,
  memberName: string
): Promise<Ticket> {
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
  // issued → pending に遷移（チェックイン＝回収）
  tickets[idx].status = "pending";
  tickets[idx].member_id = memberId;
  tickets[idx].member_name = memberName;
  tickets[idx].used_at = nowStr();
  saveTickets(tickets);
  // 利用履歴に記録
  const members = loadMembers();
  const memberIdx = members.findIndex((m) => m.id === memberId);
  if (memberIdx !== -1) {
    members[memberIdx].ticket_count = Math.max(0, members[memberIdx].ticket_count - 1);
    saveMembers(members);
  }
  const history = loadHistory();
  history.push({
    id:          historyIdSeq++,
    member_id:   memberId,
    used_at:     nowStr(),
    fee:         0,
    ticket_used: 1,
    note:        `回数券チェックイン（バーコード: ${barcodeId}）`,
  });
  saveHistory(history);
  return tickets[idx];
}

/** 複数回数券のステータスを一括更新 */
export async function updateTicketStatusBatch(
  barcodeIds: string[],
  status: TicketStatus
): Promise<void> {
  const tickets = loadTickets();
  const now = nowStr();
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
// 月次集計（Webプレビュー用モック）
// ========================================

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 月別集計データを取得する（報告書①用） */
export async function getMonthlySummary(
  year: number,
  month: number
): Promise<DailySummary[]> {
  const history = loadHistory();
  const members = loadMembers();
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const startStr = `${year}/${String(month).padStart(2, "0")}/01`;
  const endDate = new Date(year, month, 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  const monthHistory = history.filter(
    (h) => h.used_at >= startStr && h.used_at < endStr && h.ticket_used >= 0
  );

  const daysInMonth = new Date(year, month, 0).getDate();
  const summaries: DailySummary[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
    const dayHistory = monthHistory.filter((h) => h.used_at.startsWith(dayStr));

    const summary: DailySummary = {
      day,
      weekday: WEEKDAYS[new Date(year, month - 1, day).getDay()],
      totalVisitors: 0,
      freeVisitors: 0,
      inSeniorDrop: 0,
      inJuniorDrop: 0,
      inSeniorTicket: 0,
      inJuniorTicket: 0,
      outSeniorDrop: 0,
      outJuniorDrop: 0,
      outSeniorTicket: 0,
      outJuniorTicket: 0,
      totalFee: 0,
    };

    for (const h of dayHistory) {
      if (h.ticket_used < 0) continue; // 回数券発行は除外
      const member = memberMap.get(h.member_id);
      if (!member) continue;

      summary.totalVisitors++;
      summary.totalFee += h.fee;

      if (h.fee === 0 && h.ticket_used === 0) {
        summary.freeVisitors++;
      }
    }

    summaries.push(summary);
  }

  return summaries;
}

/** 月別集計サマリー（プレビュー用） */
export async function getMonthlyOverview(year: number, month: number): Promise<{
  activeDays: number;
  totalVisitors: number;
  totalFee: number;
  reviewingTickets: number;
}> {
  const summaries = await getMonthlySummary(year, month);
  const tickets = loadTickets();

  const startStr = `${year}/${String(month).padStart(2, "0")}/01`;
  const endDate = new Date(year, month, 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  const reviewingCount = tickets.filter(
    (t) => t.status === "reviewing" && t.used_at && t.used_at >= startStr && t.used_at < endStr
  ).length;

  return {
    activeDays: summaries.filter((s) => s.totalVisitors > 0).length,
    totalVisitors: summaries.reduce((sum, s) => sum + s.totalVisitors, 0),
    totalFee: summaries.reduce((sum, s) => sum + s.totalFee, 0),
    reviewingTickets: reviewingCount,
  };
}

// ========================================
// USB連携（Webプレビュー用モック）
// ========================================

/** USB出力用JSONを生成する（reviewing状態の回数券を対象月で絞り込み） */
export async function generateUsbExport(targetMonth: string): Promise<UsbExportFile> {
  const tickets = loadTickets();
  const members = loadMembers();
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const [year, month] = targetMonth.split("-");
  const startStr = `${year}/${month}/01`;
  const endDate = new Date(parseInt(year), parseInt(month), 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  const targetTickets = tickets.filter(
    (t) =>
      t.status === "pending" &&
      t.used_at &&
      t.used_at >= startStr &&
      t.used_at < endStr
  );

  return {
    format_version: "1.0",
    exported_at: new Date().toISOString(),
    target_month: targetMonth,
    source_app: "shakyou",
    tickets: targetTickets.map((t) => ({
      barcode_id: t.barcode_id,
      serial_no: t.serial_no,
      member_name: t.member_id
        ? (memberMap.get(t.member_id)?.name ?? "不明")
        : "不明",
      fee_unit: t.fee_unit,
      used_at: t.used_at ?? "",
    })),
  };
}

/** USB取込：承認済みJSONを読み込んでステータスを更新する */
export async function importUsbApproved(data: UsbApprovedFile): Promise<number> {
  const tickets = loadTickets();
  let updatedCount = 0;

  for (const id of data.approved_barcode_ids) {
    const idx = tickets.findIndex((t) => t.barcode_id === id);
    if (idx !== -1 && tickets[idx].status === "reviewing") {
      tickets[idx].status = "available";
      tickets[idx].reviewed_at = nowStr();
      updatedCount++;
    }
  }

  saveTickets(tickets);
  return updatedCount;
}

/** 対象月のpending回数券をreviewing状態に更新（USB出力後の処理） */
export async function markTicketsAsReviewing(targetMonth: string): Promise<number> {
  const tickets = loadTickets();
  const [year, month] = targetMonth.split("-");
  const startStr = `${year}/${month}/01`;
  const endDate = new Date(parseInt(year), parseInt(month), 1);
  const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;

  let count = 0;
  for (const t of tickets) {
    if (
      t.status === "pending" &&
      t.used_at &&
      t.used_at >= startStr &&
      t.used_at < endStr
    ) {
      t.status = "reviewing";
      count++;
    }
  }

  saveTickets(tickets);
  return count;
}
