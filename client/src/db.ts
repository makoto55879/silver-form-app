// ========================================
// DB操作ユーティリティ（localStorage版）
// Webプレビュー用：TauriアプリではSQLiteを使用
// ========================================

import type { Member, MemberFormData, UsageHistory } from "./types";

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
 * 回数券を発行する（枚数追加・料金記録）
 * @param memberId  利用者ID
 * @param count     発行枚数
 * @param totalFee  合計金額（円）
 */
export async function issueTicket(
  memberId: number,
  count: number,
  totalFee: number
): Promise<void> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  // 回数券枚数を加算
  members[idx].ticket_count += count;
  saveMembers(members);

  // 発行記録を履歴に保存（購入の記録としてfeeを記録、ticket_usedは負値で発行枚数を表現）
  const history = loadHistory();
  history.push({
    id:          historyIdSeq++,
    member_id:   memberId,
    used_at:     nowStr(),
    fee:         totalFee,
    ticket_used: -count, // 負値で「発行」を表現（正値は「消費」）
    note:        `回数券発行 ${count}枚`,
  });
  saveHistory(history);
}

/** 利用履歴を取得（直近20件） */
export async function getUsageHistory(memberId: number): Promise<UsageHistory[]> {
  return loadHistory()
    .filter((h) => h.member_id === memberId)
    .sort((a, b) => b.used_at.localeCompare(a.used_at))
    .slice(0, 20);
}
