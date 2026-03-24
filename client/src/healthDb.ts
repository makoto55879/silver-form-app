// ========================================
// 健康福祉課アプリ DB操作（localStorage版）
// ========================================

import type { HealthSession, HealthTicketEntry, VerifyStatus } from "./healthTypes";

const SESSION_KEY = "health_sessions";

function loadSessions(): HealthSession[] {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveSessions(sessions: HealthSession[]): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessions));
}

function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 全セッションを取得（新しい順） */
export async function getAllSessions(): Promise<HealthSession[]> {
  return loadSessions().sort((a, b) => b.imported_at.localeCompare(a.imported_at));
}

/** セッションIDでセッションを取得 */
export async function getSessionById(sessionId: string): Promise<HealthSession | null> {
  const sessions = loadSessions();
  return sessions.find((s) => s.session_id === sessionId) ?? null;
}

/** USBファイルからセッションを作成する */
export async function createSessionFromUsb(data: {
  target_month: string;
  tickets: Array<{
    barcode_id: string;
    serial_no: number;
    member_name: string;
    fee_unit: 100 | 200 | 300;
    used_at: string;
  }>;
}): Promise<HealthSession> {
  const sessions = loadSessions();

  // 同月のセッションが既に存在する場合は上書き確認のため返す
  const existing = sessions.find((s) => s.target_month === data.target_month);
  if (existing) {
    // 既存セッションを削除して再作成
    const filtered = sessions.filter((s) => s.target_month !== data.target_month);
    const newSession: HealthSession = {
      session_id: generateSessionId(),
      target_month: data.target_month,
      imported_at: new Date().toLocaleString("ja-JP"),
      entries: data.tickets.map((t) => ({
        ...t,
        verify_status: "pending" as VerifyStatus,
        scanned_at: null,
      })),
    };
    filtered.push(newSession);
    saveSessions(filtered);
    return newSession;
  }

  const newSession: HealthSession = {
    session_id: generateSessionId(),
    target_month: data.target_month,
    imported_at: new Date().toLocaleString("ja-JP"),
    entries: data.tickets.map((t) => ({
      ...t,
      verify_status: "pending" as VerifyStatus,
      scanned_at: null,
    })),
  };
  sessions.push(newSession);
  saveSessions(sessions);
  return newSession;
}

/** バーコードをスキャンして照合する */
export async function scanBarcode(
  sessionId: string,
  barcodeId: string
): Promise<{ status: VerifyStatus; entry: HealthTicketEntry | null }> {
  const sessions = loadSessions();
  const sessionIdx = sessions.findIndex((s) => s.session_id === sessionId);
  if (sessionIdx === -1) return { status: "not_found", entry: null };

  const session = sessions[sessionIdx];
  const entryIdx = session.entries.findIndex((e) => e.barcode_id === barcodeId);

  if (entryIdx === -1) {
    return { status: "not_found", entry: null };
  }

  const entry = session.entries[entryIdx];

  if (entry.verify_status === "ok") {
    return { status: "duplicate", entry };
  }

  session.entries[entryIdx] = {
    ...entry,
    verify_status: "ok",
    scanned_at: new Date().toLocaleString("ja-JP"),
  };

  sessions[sessionIdx] = session;
  saveSessions(sessions);

  return { status: "ok", entry: session.entries[entryIdx] };
}

/** セッションの照合進捗を取得 */
export function getSessionProgress(session: HealthSession): {
  total: number;
  verified: number;
  pending: number;
  notFound: number;
  duplicate: number;
  progressPercent: number;
} {
  const total = session.entries.length;
  const verified = session.entries.filter((e) => e.verify_status === "ok").length;
  const pending = session.entries.filter((e) => e.verify_status === "pending").length;
  const notFound = session.entries.filter((e) => e.verify_status === "not_found").length;
  const duplicate = session.entries.filter((e) => e.verify_status === "duplicate").length;
  const progressPercent = total === 0 ? 0 : Math.round((verified / total) * 100);

  return { total, verified, pending, notFound, duplicate, progressPercent };
}

/** 承認済みJSONを生成する（USB出力用） */
export async function generateApprovedJson(sessionId: string): Promise<{
  format_version: "1.0";
  exported_at: string;
  target_month: string;
  source_app: "kenkou_fukushi";
  approved_barcode_ids: string[];
} | null> {
  const session = await getSessionById(sessionId);
  if (!session) return null;

  const approvedIds = session.entries
    .filter((e) => e.verify_status === "ok")
    .map((e) => e.barcode_id);

  return {
    format_version: "1.0",
    exported_at: new Date().toISOString(),
    target_month: session.target_month,
    source_app: "kenkou_fukushi",
    approved_barcode_ids: approvedIds,
  };
}
