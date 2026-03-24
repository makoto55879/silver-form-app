// ========================================
// 利用者登録・編集フォーム画面
// ========================================

import React, { useState, useEffect } from "react";
import type { MemberFormData, Screen } from "../types";
import { getMemberById, insertMember, updateMember } from "../db";
import TextInput from "../components/TextInput";
import GenderRadio from "../components/GenderRadio";
import ResidenceRadio from "../components/ResidenceRadio";

interface MemberFormPageProps {
  mode: "register" | "edit";
  memberId?: number;
  onNavigate: (screen: Screen, memberId?: number) => void;
  /** 登録後にチェックインへ進む場合のコールバック */
  onRegisteredAndCheckIn?: (memberId: number) => void;
}

const DEFAULT_FORM: MemberFormData = {
  name:             "",
  name_kana:        "",
  birth_date:       "",
  gender:           "male",
  residence:        "in_village",
  phone:            "",
  memo:             "",
  uses_power_rehab: false,
  ticket_count:     0,
};

const MemberFormPage: React.FC<MemberFormPageProps> = ({
  mode,
  memberId,
  onNavigate,
  onRegisteredAndCheckIn,
}) => {
  const [form, setForm] = useState<MemberFormData>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof MemberFormData, string>>>({});
  const [isLoading, setIsLoading] = useState(mode === "edit");
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && memberId) {
      getMemberById(memberId).then((m) => {
        if (m) {
          setForm({
            name:             m.name,
            name_kana:        m.name_kana,
            birth_date:       m.birth_date,
            gender:           m.gender,
            residence:        m.residence,
            phone:            m.phone,
            memo:             m.memo,
            uses_power_rehab: m.uses_power_rehab,
            ticket_count:     m.ticket_count,
          });
        }
        setIsLoading(false);
      });
    }
  }, [mode, memberId]);

  const setField = <K extends keyof MemberFormData>(key: K, value: MemberFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof MemberFormData, string>> = {};
    if (!form.name.trim())       e.name = "氏名を入力してください";
    if (!form.name_kana.trim())  e.name_kana = "ふりがなを入力してください";
    else if (!/^[ぁ-んー\s]+$/.test(form.name_kana))
      e.name_kana = "ふりがなはひらがなで入力してください";
    if (!form.birth_date)        e.birth_date = "生年月日を入力してください";
    if (form.phone && !/^[\d\-\(\)\s]+$/.test(form.phone))
      e.phone = "電話番号の形式が正しくありません";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async (andCheckIn = false) => {
    if (!validate()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setIsSaving(true);
    try {
      if (mode === "register") {
        const newId = await insertMember(form);
        setSaveMessage("登録が完了しました！");
        setTimeout(() => {
          if (andCheckIn && onRegisteredAndCheckIn) {
            onRegisteredAndCheckIn(newId);
          } else {
            onNavigate("member-detail", newId);
          }
        }, 800);
      } else if (mode === "edit" && memberId) {
        await updateMember(memberId, form);
        setSaveMessage("更新が完了しました！");
        setTimeout(() => onNavigate("member-detail", memberId), 800);
      }
    } catch {
      setSaveMessage("保存に失敗しました。もう一度お試しください。");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-xl text-gray-500">読み込み中...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {saveMessage && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-xl shadow-xl text-lg font-bold ${
            saveMessage.includes("失敗") ? "bg-red-600 text-white" : "bg-green-600 text-white"
          }`}
          role="alert"
        >
          {saveMessage.includes("失敗") ? "⚠ " : "✅ "}{saveMessage}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-2xl mx-auto space-y-1">

          {/* バリデーションエラー一覧 */}
          {Object.keys(errors).length > 0 && (
            <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 mb-4" role="alert">
              <p className="text-red-700 font-bold text-lg mb-2">⚠ 入力内容を確認してください</p>
              <ul className="list-disc list-inside space-y-1">
                {Object.values(errors).filter(Boolean).map((err, i) => (
                  <li key={i} className="text-red-600 text-base">{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 氏名 */}
          <TextInput
            label="氏名"
            value={form.name}
            onChange={(v) => setField("name", v)}
            placeholder="例：山田 花子"
            required
            error={errors.name}
            hint="姓と名の間にスペースを入れてください"
            maxLength={50}
          />

          {/* ふりがな */}
          <TextInput
            label="ふりがな"
            value={form.name_kana}
            onChange={(v) => setField("name_kana", v)}
            placeholder="例：やまだ はなこ"
            required
            error={errors.name_kana}
            hint="ひらがなで入力してください"
            maxLength={50}
          />

          {/* 生年月日 */}
          <div className="mb-5">
            <label className="form-label">
              生年月日 <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={form.birth_date}
              onChange={(e) => setField("birth_date", e.target.value)}
              max={new Date().toISOString().split("T")[0]}
              min="1900-01-01"
              className={`
                w-full text-xl px-4 py-4 rounded-xl border-2
                focus:outline-none focus:ring-3 focus:ring-orange-100
                transition-colors duration-100
                ${errors.birth_date
                  ? "border-red-400 focus:border-red-500 bg-red-50"
                  : "border-gray-300 focus:border-orange-400 bg-white"
                }
              `}
            />
            {form.birth_date && (
              <p className="text-base text-orange-600 font-medium mt-1">
                ✓ 現在の年齢：
                {(() => {
                  const today = new Date();
                  const birth = new Date(form.birth_date);
                  let age = today.getFullYear() - birth.getFullYear();
                  const m = today.getMonth() - birth.getMonth();
                  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
                  return age;
                })()}
                歳
              </p>
            )}
            {errors.birth_date && (
              <p className="form-error">{errors.birth_date}</p>
            )}
          </div>

          {/* 性別 */}
          <GenderRadio
            value={form.gender}
            onChange={(v) => setField("gender", v)}
          />

          {/* 在住区分（村内・村外） */}
          <ResidenceRadio
            value={form.residence}
            onChange={(v) => setField("residence", v)}
          />

          {/* パワーリハビリ利用 */}
          <div className="mb-5">
            <label className="form-label">パワーリハビリ利用</label>
            <div className="flex gap-4">
              {[
                { val: true,  label: "利用する",    emoji: "💪" },
                { val: false, label: "利用しない",  emoji: "🚶" },
              ].map((opt) => {
                const isSelected = form.uses_power_rehab === opt.val;
                return (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setField("uses_power_rehab", opt.val)}
                    className={`
                      flex-1 flex flex-col items-center gap-2
                      py-4 px-3 rounded-xl border-2
                      font-bold text-lg
                      transition-all duration-100
                      min-h-[90px]
                      ${isSelected
                        ? "bg-blue-500 border-blue-500 text-white shadow-md"
                        : "bg-white border-gray-300 text-gray-700 hover:border-blue-300 hover:bg-blue-50"
                      }
                    `}
                    aria-pressed={isSelected}
                  >
                    <span className="text-3xl">{opt.emoji}</span>
                    <span>{opt.label}</span>
                    {isSelected && <span className="text-xs opacity-80">✓ 選択中</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 電話番号 */}
          <TextInput
            label="電話番号（任意）"
            value={form.phone}
            onChange={(v) => setField("phone", v)}
            placeholder="例：090-1234-5678"
            type="tel"
            error={errors.phone}
            maxLength={20}
          />

          {/* メモ */}
          <div className="mb-5">
            <label className="form-label">メモ（任意）</label>
            <textarea
              value={form.memo}
              onChange={(e) => setField("memo", e.target.value)}
              placeholder="健康状態や注意事項など"
              rows={3}
              maxLength={200}
              className="w-full text-lg px-4 py-3 border-2 border-gray-300 rounded-lg
                         focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100 resize-none"
            />
            <p className="text-sm text-gray-400 text-right mt-1">{form.memo.length}/200文字</p>
          </div>
        </div>
      </div>

      {/* フッターボタン */}
      <div className="bg-white border-t border-gray-200 px-4 py-4 shadow-lg flex-shrink-0">
        <div className="max-w-2xl mx-auto flex flex-col gap-3">
          {/* 新規登録時のみ「登録してチェックインへ」ボタンを表示 */}
          {mode === "register" && onRegisteredAndCheckIn && (
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={isSaving}
              className="btn-senior-primary w-full bg-orange-600 hover:bg-orange-700"
            >
              {isSaving ? "保存中..." : "✅ 登録してチェックインへ進む"}
            </button>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onNavigate(mode === "edit" ? "member-detail" : "home", memberId)}
              className="btn-senior-outline flex-1"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={isSaving}
              className="btn-senior-primary flex-[2]"
            >
              {isSaving
                ? "保存中..."
                : mode === "register"
                  ? "📝 登録のみ"
                  : "💾 更新する"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemberFormPage;
