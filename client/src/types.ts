// ========================================
// 型定義
// ========================================

export type Gender = "male" | "female" | "other";

export const GENDER_LABELS: Record<Gender, string> = {
  male: "男性",
  female: "女性",
  other: "その他",
};

/** 在住区分：高知県日高村内か村外か */
export type ResidenceType = "in_village" | "out_of_village";

export const RESIDENCE_LABELS: Record<ResidenceType, string> = {
  in_village:      "村内（日高村在住）",
  out_of_village:  "村外",
};

// ========================================
// 利用者データ
// ========================================

export interface Member {
  id: number;
  name: string;
  name_kana: string;
  /** 生年月日（YYYY-MM-DD形式） */
  birth_date: string;
  gender: Gender;
  /** 在住区分 */
  residence: ResidenceType;
  phone: string;
  memo: string;
  /** パワーリハビリ利用者フラグ */
  uses_power_rehab: boolean;
  /** 回数券残枚数（将来の回数券機能用に残す） */
  ticket_count: number;
  created_at: string;
}

export interface MemberFormData {
  name: string;
  name_kana: string;
  birth_date: string;
  gender: Gender;
  residence: ResidenceType;
  phone: string;
  memo: string;
  uses_power_rehab: boolean;
  ticket_count: number;
}

// ========================================
// 都度利用履歴
// ========================================

export interface UsageHistory {
  id: number;
  member_id: number;
  used_at: string;
  /** 受付時に計算された利用料金（円） */
  fee: number;
  /** 回数券消費枚数（都度利用は0） */
  ticket_used: number;
  note: string;
}

// ========================================
// 金額計算
// ========================================

export interface FeeCondition {
  /** 来館時の年齢 */
  age: number;
  /** 在住区分 */
  residence: ResidenceType;
  /** パワーリハビリ利用するか */
  uses_power_rehab: boolean;
}

export interface FeeResult {
  /** 1回あたり利用料金（円）。無料の場合は0 */
  fee: number;
  /** 料金の内訳説明 */
  breakdown: string;
  /** 無料対象かどうか */
  isFree: boolean;
}

/**
 * 1回あたりのジム利用料金を計算する
 *
 * 料金体系：
 * ・無料対象：中学生以下（15歳以下）、またはパワリハ対象者
 * ・村内在住：60歳以上 → 100円 / 60歳未満 → 200円
 * ・村外在住：60歳以上 → 200円 / 60歳未満 → 300円
 */
export function calcFee(cond: FeeCondition): FeeResult {
  // 無料対象①：パワリハ対象者
  if (cond.uses_power_rehab) {
    return { fee: 0, breakdown: "パワーリハビリ対象者 → 無料", isFree: true };
  }

  // 無料対象②：中学生以下（15歳以下）
  if (cond.age <= 15) {
    return { fee: 0, breakdown: "中学生以下（15歳以下） → 無料", isFree: true };
  }

  const inVillage = cond.residence === "in_village";
  const isSenior = cond.age >= 60; // 60歳以上

  let fee = 0;
  let breakdown = "";

  if (inVillage && isSenior) {
    fee = 100;
    breakdown = `村内在住・${cond.age}歳（60歳以上） → 100円`;
  } else if (inVillage && !isSenior) {
    fee = 200;
    breakdown = `村内在住・${cond.age}歳（60歳未満） → 200円`;
  } else if (!inVillage && isSenior) {
    fee = 200;
    breakdown = `村外在住・${cond.age}歳（60歳以上） → 200円`;
  } else {
    fee = 300;
    breakdown = `村外在住・${cond.age}歳（60歳未満） → 300円`;
  }

  return { fee, breakdown, isFree: false };
}

/** 回数券の種類 */
export type TicketType = "single" | "bulk_11";

export interface TicketFeeResult {
  /** 購入枚数 */
  count: number;
  /** 合計金額（円） */
  totalFee: number;
  /** 1枚あたりの金額 */
  unitFee: number;
  /** 値引き額（まとめ売りの場合） */
  discount: number;
  /** 内訳説明 */
  breakdown: string;
}

/**
 * 回数券の料金を計算する
 *
 * ・ばら売り（1枚〜）：1枚あたりの料金 × 枚数
 * ・11枚綴り：1枚あたり料金 × 10枚分（1枚分値引き）
 */
export function calcTicketFee(
  cond: FeeCondition,
  type: TicketType
): TicketFeeResult {
  const { fee: unitFee, isFree } = calcFee(cond);

  if (isFree) {
    return {
      count: type === "bulk_11" ? 11 : 1,
      totalFee: 0,
      unitFee: 0,
      discount: 0,
      breakdown: "無料対象者のため回数券は不要です",
    };
  }

  if (type === "bulk_11") {
    // 11枚綴り：1枚分値引き（10枚分の金額）
    const totalFee = unitFee * 10;
    const discount = unitFee;
    return {
      count: 11,
      totalFee,
      unitFee,
      discount,
      breakdown: `11枚綴り：${unitFee}円 × 10枚分 = ${totalFee}円（${discount}円引き）`,
    };
  } else {
    // ばら売り：1枚
    return {
      count: 1,
      totalFee: unitFee,
      unitFee,
      discount: 0,
      breakdown: `ばら売り1枚：${unitFee}円`,
    };
  }
}

/** 生年月日（YYYY-MM-DD）から現在の年齢を計算する */
export function calcAge(birthDate: string): number {
  if (!birthDate) return 0;
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

// ========================================
// 画面定義
// ========================================

export type Screen =
  | "home"
  | "member-search"
  | "member-detail"
  | "member-register"
  | "member-edit"
  | "usage-checkin"
  | "ticket-issue"
  // 管理者画面
  | "admin-menu"
  | "admin-member"
  | "admin-health"
  | "monthly-report"
  | "ticket-manage"
  | "ticket-print"
  | "usb-export"
  | "usb-import";

// ========================================
// 回数券データ
// ========================================

export type TicketStatus = "available" | "issued" | "pending" | "reviewing";

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  available: "払い出し可能",
  issued:    "住民保持中",
  pending:   "回収済み",
  reviewing: "承認待ち",
};

export interface Ticket {
  barcode_id: string;
  serial_no: number;
  member_id: number | null;
  member_name: string | null;
  fee_unit: 100 | 200 | 300;
  status: TicketStatus;
  issued_at: string | null;
  used_at: string | null;
  reviewed_at: string | null;
  created_at: string;
}

// 日別集計（報告書①用）
export interface DailySummary {
  day: number;
  weekday: string;
  totalVisitors: number;
  freeVisitors: number;
  inSeniorDrop: number;
  inJuniorDrop: number;
  inSeniorTicket: number;
  inJuniorTicket: number;
  outSeniorDrop: number;
  outJuniorDrop: number;
  outSeniorTicket: number;
  outJuniorTicket: number;
  totalFee: number;
}

// USB出力ファイル型
export interface UsbExportTicket {
  barcode_id: string;
  serial_no: number;
  member_name: string;
  fee_unit: 100 | 200 | 300;
  used_at: string;
}

export interface UsbExportFile {
  format_version: "1.0";
  exported_at: string;
  target_month: string;
  source_app: "shakyou";
  tickets: UsbExportTicket[];
}

export interface UsbApprovedFile {
  format_version: "1.0";
  exported_at: string;
  target_month: string;
  source_app: "kenkou_fukushi";
  approved_barcode_ids: string[];
}
