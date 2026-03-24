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
// 金額計算（プレースホルダー）
// ※ 実際の料金体系はユーザーから後日提供予定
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
  /** 利用料金（円） */
  fee: number;
  /** 料金の内訳説明 */
  breakdown: string;
}

/**
 * 利用料金を計算する（プレースホルダー実装）
 * ※ 実際の料金体系が決まり次第、この関数を更新してください
 *
 * 現在の仮ルール（要確認・要更新）：
 * - 村内・パワリハあり: 300円
 * - 村内・パワリハなし: 200円
 * - 村外・パワリハあり: 500円
 * - 村外・パワリハなし: 400円
 */
export function calcFee(cond: FeeCondition): FeeResult {
  // TODO: 実際の料金体系に差し替えてください
  const inVillage = cond.residence === "in_village";
  const withRehab = cond.uses_power_rehab;

  let fee = 0;
  let breakdown = "";

  if (inVillage && withRehab) {
    fee = 300;
    breakdown = "村内・パワリハあり → 300円（仮）";
  } else if (inVillage && !withRehab) {
    fee = 200;
    breakdown = "村内・パワリハなし → 200円（仮）";
  } else if (!inVillage && withRehab) {
    fee = 500;
    breakdown = "村外・パワリハあり → 500円（仮）";
  } else {
    fee = 400;
    breakdown = "村外・パワリハなし → 400円（仮）";
  }

  return { fee, breakdown };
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
  | "usage-checkin";
