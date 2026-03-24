// ========================================
// 型定義
// ========================================

export type Gender = "male" | "female" | "other";

export const GENDER_LABELS: Record<Gender, string> = {
  male: "男性",
  female: "女性",
  other: "その他",
};

export interface Member {
  id: number;
  name: string;
  name_kana: string;
  age: number;
  gender: Gender;
  city: string;
  phone: string;
  memo: string;
  ticket_count: number;
  created_at: string;
}

export interface MemberFormData {
  name: string;
  name_kana: string;
  age: number;
  gender: Gender;
  city: string;
  phone: string;
  memo: string;
  ticket_count: number;
}

export interface UsageHistory {
  id: number;
  member_id: number;
  used_at: string;
  ticket_used: number;
  note: string;
}

export type Screen =
  | "home"
  | "member-search"
  | "member-detail"
  | "member-register"
  | "member-edit"
  | "usage-checkin";

// 市区町村リスト（カスタマイズ可能）
export const CITY_LIST = [
  "札幌市",
  "仙台市",
  "さいたま市",
  "千葉市",
  "横浜市",
  "川崎市",
  "相模原市",
  "新潟市",
  "静岡市",
  "浜松市",
  "名古屋市",
  "京都市",
  "大阪市",
  "堺市",
  "神戸市",
  "岡山市",
  "広島市",
  "北九州市",
  "福岡市",
  "熊本市",
];
