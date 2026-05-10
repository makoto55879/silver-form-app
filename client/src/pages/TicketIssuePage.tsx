// ========================================
// 回数券発行画面
// ========================================
// フロー：利用者検索 → 選択 → 種類選択（ばら売り/11枚綴り） → 金額確認 → 発行完了
// ========================================

import React, { useState, useCallback, useEffect } from "react";
import type { Member, Screen, TicketType } from "../types";
import { RESIDENCE_LABELS, calcFee, calcTicketFee, calcAge } from "../types";
import { searchMembers, getAllMembers, issueTicket } from "../db";
import { useKeyboardFocus } from "../hooks/useKeyboard";

type Step =
  | "search"        // 利用者を検索
  | "ticket-type"   // 種類選択（ばら売り/11枚綴り）
  | "confirm"       // 金額確認
  | "done";         // 発行完了

interface TicketIssuePageProps {
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const TicketIssuePage: React.FC<TicketIssuePageProps> = ({ onNavigate }) => {
  const [step, setStep] = useState<Step>("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [ticketType, setTicketType] = useState<TicketType>("bulk_11");
  const [isProcessing, setIsProcessing] = useState(false);
  const [issuedResult, setIssuedResult] = useState<{ count: number; totalFee: number; barcodeIds: string[] } | null>(null);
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
    setStep("ticket-type");
  };

  const handleIssue = async () => {
    if (!selectedMember) return;
    setIsProcessing(true);
    try {
      const age = calcAge(selectedMember.birth_date);
      const result = calcTicketFee(
        { age, residence: selectedMember.residence, uses_power_rehab: selectedMember.uses_power_rehab },
        ticketType
      );
      const feeUnit = (result.unitFee || 100) as 100 | 200 | 300;
      const issued = await issueTicket(selectedMember.id, result.count, result.totalFee, feeUnit);
      setIssuedResult({ count: result.count, totalFee: result.totalFee, barcodeIds: issued.barcodeIds });
      setStep("done");
    } catch (e) {
      alert("回数券の発行に失敗しました: " + String(e));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setStep("search");
    setQuery("");
    setSelectedMember(null);
    setTicketType("bulk_11");
    setIssuedResult(null);
    loadAll();
  };

  // ===== 発行完了画面 =====
  if (step === "done" && selectedMember && issuedResult) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-blue-50 to-white px-6">
        <div className="max-w-md w-full text-center">
          <div className="text-8xl mb-6">🎫</div>
          <h2 className="text-3xl font-black text-blue-700 mb-3">
            回数券を発行しました！
          </h2>
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-blue-200">
            <p className="text-2xl font-bold text-gray-800 mb-1">{selectedMember.name} さん</p>
            <p className="text-gray-500 mb-4">{selectedMember.name_kana}</p>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">発行枚数</p>
                <p className="text-4xl font-black text-blue-700 mt-1">
                  {issuedResult.count}<span className="text-xl">枚</span>
                </p>
              </div>
              <div className="bg-orange-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">お支払い金額</p>
                {issuedResult.totalFee === 0 ? (
                  <p className="text-4xl font-black text-green-700 mt-1">無料</p>
                ) : (
                  <p className="text-4xl font-black text-orange-700 mt-1">
                    ¥{issuedResult.totalFee.toLocaleString()}
                  </p>
                )}
              </div>
            </div>
            {/* バーコードID一覧（BUG-12修正） */}
            <div className="bg-gray-50 rounded-xl p-4 text-left">
              <p className="text-xs text-gray-500 mb-2">発行バーコードID（回数券に印刷されます）</p>
              <div className="flex flex-wrap gap-2">
                {issuedResult.barcodeIds.map((id) => (
                  <span key={id} className="font-mono text-sm font-bold bg-white border border-gray-300 rounded px-2 py-1 text-gray-800">
                    {id}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <p className="text-lg text-gray-600 mb-8">
            {issuedResult.totalFee > 0
              ? "料金をお受け取りください。"
              : ""}
            <br />回数券をお渡しください。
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

  // ===== 金額確認画面 =====
  if (step === "confirm" && selectedMember) {
    const age = calcAge(selectedMember.birth_date);
    const feeResult = calcFee({
      age,
      residence: selectedMember.residence,
      uses_power_rehab: selectedMember.uses_power_rehab,
    });
    const ticketResult = calcTicketFee(
      { age, residence: selectedMember.residence, uses_power_rehab: selectedMember.uses_power_rehab },
      ticketType
    );

    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-blue-50 to-white">
        <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-5">

          {/* 利用者情報 */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
            <h2 className="text-xl font-bold text-gray-700 mb-4 pb-2 border-b-2 border-blue-200">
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
                { label: "年齢",     value: `${age}歳` },
                { label: "在住区分", value: RESIDENCE_LABELS[selectedMember.residence] },
                { label: "パワリハ", value: selectedMember.uses_power_rehab ? "利用する" : "利用しない" },
                { label: "1回料金",  value: feeResult.isFree ? "無料" : `¥${feeResult.fee}` },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-50 rounded-lg px-4 py-2">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-base font-bold text-gray-800">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 回数券内容 */}
          <div className={`bg-white rounded-2xl shadow-md border-2 p-6 text-center ${
            ticketResult.totalFee === 0 ? "border-green-300" : "border-blue-300"
          }`}>
            <h2 className="text-xl font-bold text-gray-700 mb-1">🎫 回数券の内容</h2>
            <p className="text-sm text-gray-500 mb-4">
              {ticketType === "bulk_11" ? "11枚綴り（1枚分値引き）" : "ばら売り（1枚）"}
            </p>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">発行枚数</p>
                <p className="text-4xl font-black text-blue-700 mt-1">
                  {ticketResult.count}<span className="text-xl">枚</span>
                </p>
              </div>
              <div className={`rounded-xl p-4 ${ticketResult.totalFee === 0 ? "bg-green-50" : "bg-orange-50"}`}>
                <p className="text-sm text-gray-500">お支払い金額</p>
                {ticketResult.totalFee === 0 ? (
                  <p className="text-4xl font-black text-green-700 mt-1">無料</p>
                ) : (
                  <p className="text-4xl font-black text-orange-700 mt-1">
                    ¥{ticketResult.totalFee.toLocaleString()}
                  </p>
                )}
              </div>
            </div>

            <p className="text-sm text-gray-500 bg-gray-50 rounded-lg px-3 py-2 inline-block">
              {ticketResult.breakdown}
            </p>
            {ticketType === "bulk_11" && ticketResult.discount > 0 && (
              <p className="text-sm text-green-700 font-bold mt-2">
                🎉 ¥{ticketResult.discount.toLocaleString()} お得！
              </p>
            )}
          </div>

          {/* アクションボタン */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleIssue}
              disabled={isProcessing}
              className="btn-senior-primary w-full text-2xl py-5"
            >
              {isProcessing ? "処理中..." : "🎫 回数券を発行する"}
            </button>
            <button
              type="button"
              onClick={() => setStep("ticket-type")}
              className="btn-senior-outline w-full"
            >
              ← 種類選択に戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== 種類選択画面 =====
  if (step === "ticket-type" && selectedMember) {
    const age = calcAge(selectedMember.birth_date);
    const feeResult = calcFee({
      age,
      residence: selectedMember.residence,
      uses_power_rehab: selectedMember.uses_power_rehab,
    });
    const singleResult = calcTicketFee(
      { age, residence: selectedMember.residence, uses_power_rehab: selectedMember.uses_power_rehab },
      "single"
    );
    const bulkResult = calcTicketFee(
      { age, residence: selectedMember.residence, uses_power_rehab: selectedMember.uses_power_rehab },
      "bulk_11"
    );

    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-blue-50 to-white">
        <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-5">

          {/* 利用者確認 */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl flex-shrink-0
                ${selectedMember.gender === "male" ? "bg-blue-500" : selectedMember.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
                {selectedMember.name.charAt(0)}
              </div>
              <div>
                <p className="text-xl font-bold text-gray-800">{selectedMember.name}</p>
                <p className="text-sm text-gray-500">
                  {selectedMember.name_kana}　{age}歳 ・ {RESIDENCE_LABELS[selectedMember.residence]}
                </p>
              </div>
            </div>
            {feeResult.isFree && (
              <div className="mt-3 bg-green-50 rounded-xl px-4 py-2 text-green-700 font-bold text-sm">
                ✅ {feeResult.breakdown}（回数券も無料です）
              </div>
            )}
          </div>

          {/* 種類選択 */}
          <div>
            <h2 className="text-xl font-bold text-gray-700 mb-4 text-center">
              🎫 回数券の種類を選んでください
            </h2>
            <div className="flex flex-col gap-4">

              {/* 11枚綴り */}
              <button
                type="button"
                onClick={() => { setTicketType("bulk_11"); setStep("confirm"); }}
                className={`w-full rounded-2xl border-3 p-6 text-left transition-all duration-150
                  hover:shadow-lg active:scale-[0.99]
                  ${ticketType === "bulk_11"
                    ? "border-blue-500 bg-blue-50 shadow-md"
                    : "border-gray-200 bg-white hover:border-blue-300"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black text-gray-800">11枚綴り</p>
                    <p className="text-base text-gray-500 mt-1">1枚分値引き・おトクなセット</p>
                    <p className="text-sm text-gray-400 mt-1">{bulkResult.breakdown}</p>
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    {bulkResult.totalFee === 0 ? (
                      <p className="text-4xl font-black text-green-600">無料</p>
                    ) : (
                      <>
                        <p className="text-4xl font-black text-blue-700">
                          ¥{bulkResult.totalFee.toLocaleString()}
                        </p>
                        {bulkResult.discount > 0 && (
                          <p className="text-sm text-green-600 font-bold">
                            ¥{bulkResult.discount}お得
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </button>

              {/* ばら売り */}
              <button
                type="button"
                onClick={() => { setTicketType("single"); setStep("confirm"); }}
                className={`w-full rounded-2xl border-3 p-6 text-left transition-all duration-150
                  hover:shadow-lg active:scale-[0.99]
                  ${ticketType === "single"
                    ? "border-orange-500 bg-orange-50 shadow-md"
                    : "border-gray-200 bg-white hover:border-orange-300"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-black text-gray-800">ばら売り（1枚）</p>
                    <p className="text-base text-gray-500 mt-1">1枚だけ購入</p>
                    <p className="text-sm text-gray-400 mt-1">{singleResult.breakdown}</p>
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    {singleResult.totalFee === 0 ? (
                      <p className="text-4xl font-black text-green-600">無料</p>
                    ) : (
                      <p className="text-4xl font-black text-orange-700">
                        ¥{singleResult.totalFee.toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="btn-senior-outline w-full"
          >
            ← 検索に戻る
          </button>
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
            🔍 回数券を発行する利用者を検索してください
          </p>
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={handleFocus}
              placeholder="名前またはふりがなを入力..."
              className="w-full text-xl px-5 py-4 pr-14 border-2 border-blue-300 rounded-xl
                         focus:border-blue-500 focus:outline-none focus:ring-3 focus:ring-blue-100"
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
              <p className="text-base text-gray-400 mb-4">
                利用者の登録は「管理者メニュー」から行ってください
              </p>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <ul className="space-y-3">
              {results.map((member) => {
                const age = calcAge(member.birth_date);
                const { fee, isFree } = calcFee({
                  age,
                  residence: member.residence,
                  uses_power_rehab: member.uses_power_rehab,
                });
                return (
                  <li key={member.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectMember(member)}
                      className="w-full bg-white rounded-2xl shadow-md border border-gray-100 p-4
                                 hover:shadow-lg hover:border-blue-200 transition-all duration-150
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
                        <div className={`flex-shrink-0 px-4 py-2 rounded-xl font-bold text-base text-white ${
                          isFree ? "bg-green-500" : "bg-blue-500"
                        }`}>
                          {isFree ? "無料" : `¥${fee}`}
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
    </div>
  );
};

export default TicketIssuePage;
