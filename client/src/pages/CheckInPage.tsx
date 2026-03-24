// ========================================
// チェックイン画面
// ========================================

import React, { useState, useCallback, useEffect } from "react";
import type { Member, Screen } from "../types";
import { GENDER_LABELS } from "../types";
import { searchMembers, getAllMembers, checkIn } from "../db";
import { useKeyboardFocus } from "../hooks/useKeyboard";

interface CheckInPageProps {
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const CheckInPage: React.FC<CheckInPageProps> = ({ onNavigate }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [checkingInId, setCheckingInId] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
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

  const handleCheckIn = async (member: Member) => {
    if (member.ticket_count <= 0) {
      alert(`${member.name} さんの回数券がありません。\n購入手続きをお願いします。`);
      return;
    }
    setCheckingInId(member.id);
    try {
      await checkIn(member.id);
      setSuccessMessage(`✅ ${member.name} さんのチェックインが完了しました！`);
      setTimeout(() => setSuccessMessage(null), 3000);
      await handleSearch(query);
    } catch { alert("チェックインに失敗しました"); }
    finally { setCheckingInId(null); }
  };

  return (
    <div className="flex flex-col h-full">
      {successMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-green-600 text-white px-8 py-5 rounded-2xl shadow-2xl text-xl font-bold" role="alert">
          {successMessage}
        </div>
      )}

      {/* 検索バー */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 shadow-sm flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <label className="form-label text-lg">🔍 利用者を検索してチェックイン</label>
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={handleFocus}
              placeholder="名前またはふりがなを入力..."
              className="w-full text-xl px-5 py-4 pr-14 border-2 border-orange-300 rounded-xl focus:border-orange-500 focus:outline-none focus:ring-3 focus:ring-orange-100"
              autoFocus
            />
            {query && (
              <button type="button" onClick={() => handleSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-2xl">✕</button>
            )}
          </div>
        </div>
      </div>

      {/* 利用者リスト */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="max-w-2xl mx-auto">
          {isLoading && <div className="flex items-center justify-center py-12"><p className="text-xl text-gray-500">読み込み中...</p></div>}

          {!isLoading && results.length === 0 && (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">🔍</p>
              <p className="text-xl text-gray-500">利用者が見つかりません</p>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <ul className="space-y-3">
              {results.map((member) => (
                <li key={member.id} className="card-senior p-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl flex-shrink-0 ${member.gender === "male" ? "bg-blue-500" : member.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
                      {member.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-lg font-bold text-gray-800">{member.name}</p>
                      <p className="text-sm text-gray-500">{member.age}歳 ・ {GENDER_LABELS[member.gender]} ・ {member.city}</p>
                    </div>
                    <div className={`text-center px-3 py-2 rounded-lg flex-shrink-0 ${member.ticket_count > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                      <div className="text-xs font-medium">残り</div>
                      <div className="text-2xl font-bold leading-none">{member.ticket_count}</div>
                      <div className="text-xs font-medium">枚</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCheckIn(member)}
                      disabled={checkingInId === member.id || member.ticket_count <= 0}
                      className={`flex-shrink-0 px-4 py-3 rounded-xl font-bold text-base transition-all duration-100 ${member.ticket_count > 0 ? "bg-orange-500 hover:bg-orange-600 text-white" : "bg-gray-200 text-gray-400 cursor-not-allowed"} ${checkingInId === member.id ? "opacity-50" : ""}`}
                    >
                      {checkingInId === member.id ? "処理中..." : "✅ チェックイン"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default CheckInPage;
