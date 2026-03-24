// ========================================
// 健康福祉課アプリ 型定義
// ========================================

/** 照合ステータス */
export type VerifyStatus = "pending" | "ok" | "not_found" | "duplicate";

export const VERIFY_STATUS_LABELS: Record<VerifyStatus, string> = {
  pending:    "未照合",
  ok:         "照合済み",
  not_found:  "未登録",
  duplicate:  "重複",
};

/** 照合対象の回数券エントリ（USBから読み込んだデータ） */
export interface HealthTicketEntry {
  barcode_id: string;
  serial_no: number;
  member_name: string;
  fee_unit: 100 | 200 | 300;
  used_at: string;
  /** 照合ステータス */
  verify_status: VerifyStatus;
  /** スキャン日時 */
  scanned_at: string | null;
}

/** 照合セッション（1回のUSB取込分） */
export interface HealthSession {
  session_id: string;
  target_month: string;
  imported_at: string;
  entries: HealthTicketEntry[];
}

/** 健康福祉課アプリの画面定義 */
export type HealthScreen =
  | "h-home"
  | "h-usb-import"
  | "h-verify"
  | "h-report"
  | "h-usb-export";

export const HEALTH_SCREEN_TITLES: Record<HealthScreen, string> = {
  "h-home":       "健康福祉課 照合システム",
  "h-usb-import": "USBデータ取込",
  "h-verify":     "バーコード照合",
  "h-report":     "報告書確認・印刷",
  "h-usb-export": "承認データUSB出力",
};
