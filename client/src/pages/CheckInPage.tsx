// ========================================
// チェックイン画面（都度利用フロー）
// ========================================
// フロー①：名簿あり → 検索 → 選択 → 料金確認 → チェックイン完了
// フロー②：名簿なし → 新規登録へ → 登録完了後に料金確認 → チェックイン完了
// ========================================

import React, { useState, useCallback, useEffect } from "react";
import type { Member, Screen } from "../types";
import { RESIDENCE_LABELS, calcFee, calcAge } from "../types";  // isFreeを含む正式版calcFeeを使用
import { searchMembers, getAllMembers, checkInDrop } from "../db";
import { useKeyboardFocus } from "../hooks/useKeyboard";
import MemberFormPage from "./MemberFormPage";

type Step =
  | "search"          // 利用者を検索
  | "fee-confirm"     // 料金確認・チェックイン実行
  | "done"            // 完了
  | "new-register";   // 新規登録フォーム（名簿なし）

interface CheckInPageProps {
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const CheckInPage: React.FC<CheckInPageProps> = ({ onNavigate }) => {
  const [step, setStep] = useState<Step>("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedFee, setCompletedFee] = useState(0);
  const { handleFocus } = useKeyboardFocus();

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setIsLoading(true);
    try { setResults(await getAllMembers()); }
    finally { setIsLoading(false); }
  };

  const handleSearch = useCallback(async (q: string) => {
    setQuery(q);
    setIsLoading(true);
    try {
      setResults(q.trim() === "" ? await getAllMembers() : await searchMembers(q.trim()));
    } finally { setIsLoading(false); }
  }, []);

  const handleSelectMember = (member: Member) => {
    setSelectedMember(member);
    setStep("fee-confirm");
  };

  const handleCheckIn = async () => {
    if (!selectedMember) return;
    setIsProcessing(true);
    try {
      const age = calcAge(selectedMember.birth_date);
      const { fee } = calcFee({
        age,
        residence: selectedMember.residence,
        uses_power_rehab: selectedMember.uses_power_rehab,
      });
      await checkInDrop(selectedMember.id, fee);
      setCompletedFee(fee);
      setStep("done");
    } catch (e) {
      alert("チェックインに失敗しました: " + String(e));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setStep("search");
    setQuery("");
    setSelectedMember(null);
    loadAll();
  };

  // ===== 新規登録フォーム（名簿なし） =====
  if (step === "new-register") {
    return (
      <MemberFormPage
        mode="register"
        onNavigate={onNavigate}
        onRegisteredAndCheckIn={(newId) => {
          // 登録後に料金確認ステップへ
          getAllMembers().then((all) => {
            const m = all.find((x) => x.id === newId) ?? null;
            setSelectedMember(m);
            setStep("fee-confirm");
          });
        }}
      />
    );
  }

  // ===== 完了画面 =====
  if (step === "done" && selectedMember) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-green-50 to-white px-6">
        <div className="max-w-md w-full text-center">
          <div className="text-8xl mb-6">✅</div>
          <h2 className="text-3xl font-black text-green-700 mb-3">
            チェックイン完了！
          </h2>
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-green-200">
            <p className="text-2xl font-bold text-gray-800 mb-2">{selectedMember.name} さん</p>
            <p className="text-gray-500 mb-4">{selectedMember.name_kana}</p>
            <div className={`rounded-xl p-4 ${
                completedFee === 0 ? "bg-green-50" : "bg-orange-50"
              }`}>
              <p className="text-base text-gray-600">ご利用料金</p>
              {completedFee === 0 ? (
                <p className="text-5xl font-black text-green-700 mt-1">無料</p>
              ) : (
                <p className="text-5xl font-black text-orange-700 mt-1">
                  ¥{completedFee.toLocaleString()}
                </p>
              )}
            </div>
          </div>
          <p className="text-lg text-gray-600 mb-8">
            料金をお受け取りください。<br />ご利用ありがとうございます！
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="btn-senior-primary w-full text-2xl py-5"
          >
            次の方の受付へ
          </button>
        </div>
      </div>
    );
  }

  // ===== 料金確認画面 =====
  if (step === "fee-confirm" && selectedMember) {
    const age = calcAge(selectedMember.birth_date);
    const { fee, breakdown, isFree } = calcFee({
      age,
      residence: selectedMember.residence,
      uses_power_rehab: selectedMember.uses_power_rehab,
    });

    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-orange-50 to-white">
        <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-5">

          {/* 利用者情報 */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
            <h2 className="text-xl font-bold text-gray-700 mb-4 pb-2 border-b-2 border-orange-200">
              👤 利用者確認
            </h2>
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-2xl flex-shrink-0
                ${selectedMember.gender === "male" ? "bg-blue-500" : selectedMember.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
                {selectedMember.name.charAt(0)}
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{selectedMember.name}</p>
                <p className="text-base text-gray-500">{selectedMember.name_kana}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: "年齢",       value: `${age}歳` },
                { label: "在住区分",   value: RESIDENCE_LABELS[selectedMember.residence] },
                { label: "パワリハ",   value: selectedMember.uses_power_rehab ? "利用する" : "利用しない" },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-50 rounded-lg px-4 py-2">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-base font-bold text-gray-800">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 料金表示 */}
          <div className={`bg-white rounded-2xl shadow-md border-2 p-6 text-center ${
            isFree ? "border-green-300" : "border-orange-300"
          }`}>
            <h2 className="text-xl font-bold text-gray-700 mb-3">💴 ご利用料金</h2>
            {isFree ? (
              <>
                <p className="text-6xl font-black text-green-600 mb-2">無料</p>
                <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2 inline-block font-bold">
                  {breakdown}
                </p>
              </>
            ) : (
              <>
                <p className="text-6xl font-black text-orange-600 mb-2">
                  ¥{fee.toLocaleString()}
                </p>
                <p className="text-sm text-gray-500 bg-gray-50 rounded-lg px-3 py-2 inline-block">
                  {breakdown}
                </p>
              </>
            )}
          </div>

          {/* アクションボタン */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleCheckIn}
              disabled={isProcessing}
              className="btn-senior-primary w-full text-2xl py-5"
            >
              {isProcessing ? "処理中..." : isFree ? "✅ チェックイン（無料）" : "✅ 料金を受け取りチェックイン"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="btn-senior-outline w-full"
            >
              ← 検索に戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== 検索画面（デフォルト） =====
  return (
    <div className="flex flex-col h-full">
      {/* 検索バー */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 shadow-sm flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <p className="text-base font-bold text-gray-600 mb-2">
            🔍 利用者を名前で検索してください
          </p>
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={handleFocus}
              placeholder="名前またはふりがなを入力..."
              className="w-full text-xl px-5 py-4 pr-14 border-2 border-orange-300 rounded-xl
                         focus:border-orange-500 focus:outline-none focus:ring-3 focus:ring-orange-100"
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => handleSearch("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-2xl"
              >✕</button>
            )}
          </div>
          <p className="text-sm text-gray-400 mt-1 text-center">
            {isLoading ? "検索中..." : `${results.length}件`}
          </p>
        </div>
      </div>

      {/* 利用者リスト */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="max-w-2xl mx-auto">
          {!isLoading && results.length === 0 && (
            <div className="text-center py-10">
              <p className="text-5xl mb-4">🔍</p>
              <p className="text-xl text-gray-500 mb-2">
                {query ? `「${query}」に一致する方が見つかりません` : "利用者が登録されていません"}
              </p>
              <p className="text-base text-gray-400 mb-6">
                初めてご利用の方は、新規登録を行ってください
              </p>
              <button
                type="button"
                onClick={() => setStep("new-register")}
                className="btn-senior-primary"
              >
                📝 新規登録してチェックインへ
              </button>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <ul className="space-y-3">
              {results.map((member) => {
                const age = calcAge(member.birth_date);
                return (
                  <li key={member.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectMember(member)}
                      className="w-full bg-white rounded-2xl shadow-md border border-gray-100 p-4
                                 hover:shadow-lg hover:border-orange-200 transition-all duration-150
                                 text-left active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl flex-shrink-0
                          ${member.gender === "male" ? "bg-blue-500" : member.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
                          {member.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xl font-bold text-gray-800">{member.name}</p>
                          <p className="text-sm text-gray-500">
                            {member.name_kana}　{age}歳 ・ {RESIDENCE_LABELS[member.residence]}
                            {member.uses_power_rehab ? " ・ パワリハあり" : ""}
                          </p>
                        </div>
                        <div className="flex-shrink-0 bg-orange-500 text-white px-4 py-2 rounded-xl font-bold text-base">
                          選択 →
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* フッター：名簿なし */}
      <div className="bg-white border-t border-gray-200 px-4 py-3 shadow-lg flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => setStep("new-register")}
            className="btn-senior-outline w-full"
          >
            📝 名簿にない方（新規登録）
          </button>
        </div>
      </div>
    </div>
  );
};

export default CheckInPage;
