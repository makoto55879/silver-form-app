// ========================================
// 利用者登録・編集フォーム画面
// ========================================

import React, { useState, useEffect } from "react";
import type { MemberFormData, Screen } from "../types";
import { getMemberById, insertMember, updateMember } from "../db";
import TextInput from "../components/TextInput";
import DialInput from "../components/DialInput";
import GenderRadio from "../components/GenderRadio";
import CitySelector from "../components/CitySelector";

interface MemberFormPageProps {
  mode: "register" | "edit";
  memberId?: number;
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const DEFAULT_FORM: MemberFormData = {
  name: "", name_kana: "", age: 65, gender: "male",
  city: "", phone: "", memo: "", ticket_count: 10,
};

const MemberFormPage: React.FC<MemberFormPageProps> = ({ mode, memberId, onNavigate }) => {
  const [form, setForm] = useState<MemberFormData>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof MemberFormData, string>>>({});
  const [isLoading, setIsLoading] = useState(mode === "edit");
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && memberId) {
      getMemberById(memberId).then((m) => {
        if (m) setForm({ name: m.name, name_kana: m.name_kana, age: m.age, gender: m.gender, city: m.city, phone: m.phone, memo: m.memo, ticket_count: m.ticket_count });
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
    if (!form.name.trim()) e.name = "氏名を入力してください";
    if (!form.name_kana.trim()) e.name_kana = "ふりがなを入力してください";
    else if (!/^[ぁ-んー\s]+$/.test(form.name_kana)) e.name_kana = "ふりがなはひらがなで入力してください";
    if (!form.city) e.city = "在住市区町村を選択または入力してください";
    if (form.phone && !/^[\d\-\(\)\s]+$/.test(form.phone)) e.phone = "電話番号の形式が正しくありません";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setIsSaving(true);
    try {
      if (mode === "register") {
        const newId = await insertMember(form);
        setSaveMessage("登録が完了しました！");
        setTimeout(() => onNavigate("member-detail", newId), 1000);
      } else if (mode === "edit" && memberId) {
        await updateMember(memberId, form);
        setSaveMessage("更新が完了しました！");
        setTimeout(() => onNavigate("member-detail", memberId), 1000);
      }
    } catch {
      setSaveMessage("保存に失敗しました。もう一度お試しください。");
    } finally { setIsSaving(false); }
  };

  if (isLoading) return <div className="flex items-center justify-center h-full"><p className="text-xl text-gray-500">読み込み中...</p></div>;

  return (
    <div className="flex flex-col h-full">
      {saveMessage && (
        <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-xl shadow-xl text-lg font-bold ${saveMessage.includes("失敗") ? "bg-red-600 text-white" : "bg-green-600 text-white"}`} role="alert">
          {saveMessage.includes("失敗") ? "⚠ " : "✅ "}{saveMessage}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-2xl mx-auto space-y-1">
          {Object.keys(errors).length > 0 && (
            <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 mb-4" role="alert">
              <p className="text-red-700 font-bold text-lg mb-2">⚠ 入力内容を確認してください</p>
              <ul className="list-disc list-inside space-y-1">
                {Object.values(errors).filter(Boolean).map((err, i) => <li key={i} className="text-red-600 text-base">{err}</li>)}
              </ul>
            </div>
          )}

          <TextInput label="氏名" value={form.name} onChange={(v) => setField("name", v)} placeholder="例：山田 花子" required error={errors.name} hint="姓と名の間にスペースを入れてください" maxLength={50} />
          <TextInput label="ふりがな" value={form.name_kana} onChange={(v) => setField("name_kana", v)} placeholder="例：やまだ はなこ" required error={errors.name_kana} hint="ひらがなで入力してください" maxLength={50} />
          <DialInput label="年齢" value={form.age} onChange={(v) => setField("age", v)} min={1} max={120} unit="歳" />
          <GenderRadio value={form.gender} onChange={(v) => setField("gender", v)} />
          <CitySelector value={form.city} onChange={(v) => setField("city", v)} />
          {errors.city && <p className="form-error -mt-3">{errors.city}</p>}
          <TextInput label="電話番号（任意）" value={form.phone} onChange={(v) => setField("phone", v)} placeholder="例：090-1234-5678" type="tel" error={errors.phone} maxLength={20} />
          <DialInput label="初回回数券枚数" value={form.ticket_count} onChange={(v) => setField("ticket_count", v)} min={0} max={100} unit="枚" />

          <div className="mb-5">
            <label className="form-label">メモ（任意）</label>
            <textarea value={form.memo} onChange={(e) => setField("memo", e.target.value)} placeholder="健康状態や注意事項など" rows={3} maxLength={200}
              className="w-full text-lg px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100 resize-none" />
            <p className="text-sm text-gray-400 text-right mt-1">{form.memo.length}/200文字</p>
          </div>
        </div>
      </div>

      <div className="bg-white border-t border-gray-200 px-4 py-4 shadow-lg flex-shrink-0">
        <div className="max-w-2xl mx-auto flex gap-3">
          <button type="button" onClick={() => onNavigate(mode === "edit" ? "member-detail" : "home", memberId)} className="btn-senior-outline flex-1">
            キャンセル
          </button>
          <button type="button" onClick={handleSave} disabled={isSaving} className="btn-senior-primary flex-[2]">
            {isSaving ? "保存中..." : mode === "register" ? "📝 登録する" : "💾 更新する"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MemberFormPage;
