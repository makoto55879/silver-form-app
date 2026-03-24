// ========================================
// DB操作ユーティリティ（localStorage版）
// Webプレビュー用：TauriアプリではSQLiteを使用
// ========================================

import type { Member, MemberFormData, UsageHistory } from "./types";

const MEMBERS_KEY = "senior_gym_members";
const HISTORY_KEY = "senior_gym_history";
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

/** 全利用者を取得（名前順） */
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
    ...data,
    created_at: nowStr(),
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

/** チェックイン（回数券を1枚消費して履歴に記録） */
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
    id: historyIdSeq++,
    member_id: memberId,
    used_at: nowStr(),
    ticket_used: 1,
    note,
  });
  saveHistory(history);
}

/** 回数券を追加 */
export async function addTickets(
  memberId: number,
  count: number
): Promise<void> {
  const members = loadMembers();
  const idx = members.findIndex((m) => m.id === memberId);
  if (idx === -1) throw new Error(`利用者ID ${memberId} が見つかりません`);
  members[idx].ticket_count += count;
  saveMembers(members);
}

/** 利用履歴を取得（直近20件） */
export async function getUsageHistory(
  memberId: number
): Promise<UsageHistory[]> {
  const history = loadHistory()
    .filter((h) => h.member_id === memberId)
    .sort((a, b) => b.used_at.localeCompare(a.used_at))
    .slice(0, 20);
  return history;
}
