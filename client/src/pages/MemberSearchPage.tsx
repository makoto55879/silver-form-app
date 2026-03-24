// ========================================
// 利用者検索画面
// 図書館蔵書検索方式：入力しながらリアルタイムに候補を絞り込む
// ========================================

import React, { useState, useCallback, useEffect } from "react";
import type { Member, Screen } from "../types";
import { GENDER_LABELS, RESIDENCE_LABELS, calcAge } from "../types";
import { searchMembers, getAllMembers } from "../db";
import { useKeyboardFocus } from "../hooks/useKeyboard";

interface MemberSearchPageProps {
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const MemberSearchPage: React.FC<MemberSearchPageProps> = ({ onNavigate }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { handleFocus } = useKeyboardFocus();

  // 初期表示：全員を表示
  useEffect(() => {
    getAllMembers().then((all) => {
      setResults(all);
      setIsLoading(false);
    });
  }, []);

  // リアルタイム検索
  const handleSearch = useCallback(async (q: string) => {
    setQuery(q);
    setIsLoading(true);
    try {
      const found = q.trim() === ""
        ? await getAllMembers()
        : await searchMembers(q.trim());
      setResults(found);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <div className="flex flex-col h-full">
      {/* 検索バー */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 shadow-sm flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-xl">🔍</span>
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={handleFocus}
              placeholder="名前またはふりがなを入力..."
              className="w-full text-xl pl-12 pr-12 py-4 border-2 border-blue-300 rounded-xl
                         focus:border-blue-500 focus:outline-none focus:ring-3 focus:ring-blue-100"
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => handleSearch("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-2xl"
                aria-label="検索をクリア"
              >✕</button>
            )}
          </div>
          <p className="text-sm text-gray-400 mt-2 text-center">
            {isLoading ? "検索中..." : `${results.length}件が見つかりました`}
          </p>
        </div>
      </div>

      {/* 利用者リスト */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="max-w-2xl mx-auto">

          {/* 空状態 */}
          {!isLoading && results.length === 0 && (
            <div className="text-center py-16">
              <p className="text-6xl mb-4">🔍</p>
              <p className="text-xl text-gray-500 font-medium">
                {query ? `「${query}」に一致する利用者が見つかりません` : "利用者が登録されていません"}
              </p>
              {!query && (
                <button
                  type="button"
                  onClick={() => onNavigate("member-register")}
                  className="mt-6 btn-senior-primary"
                >
                  📝 新規登録する
                </button>
              )}
            </div>
          )}

          {/* 利用者カード一覧 */}
          {!isLoading && results.length > 0 && (
            <ul className="space-y-3">
              {results.map((member) => (
                <li key={member.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate("member-detail", member.id)}
                    className="w-full card-senior hover:shadow-lg hover:border-blue-200
                               transition-all duration-150 text-left active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-4">
                      {/* アバター */}
                      <div className={`
                        w-14 h-14 rounded-full flex items-center justify-center
                        text-white font-bold text-2xl flex-shrink-0
                        ${member.gender === "male" ? "bg-blue-500" :
                          member.gender === "female" ? "bg-pink-500" : "bg-gray-500"}
                      `}>
                        {member.name.charAt(0)}
                      </div>

                      {/* 情報 */}
                      <div className="flex-1 min-w-0">
                        <p className="text-xl font-bold text-gray-800">{member.name}</p>
                        <p className="text-base text-gray-500">
                          {member.name_kana}
                        </p>
                        <p className="text-sm text-gray-400">
                          {calcAge(member.birth_date)}歳 ・ {GENDER_LABELS[member.gender]} ・ {RESIDENCE_LABELS[member.residence]}
                        </p>
                      </div>

                      {/* 回数券残枚数 */}
                      <div className={`
                        text-center px-3 py-2 rounded-xl flex-shrink-0
                        ${member.ticket_count > 0
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-600"
                        }
                      `}>
                        <div className="text-xs font-medium">残り</div>
                        <div className="text-2xl font-bold leading-none">{member.ticket_count}</div>
                        <div className="text-xs font-medium">枚</div>
                      </div>

                      {/* 矢印 */}
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-6 h-6 text-gray-400 flex-shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 新規登録ボタン（フッター） */}
      <div className="bg-white border-t border-gray-200 px-4 py-3 shadow-lg flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => onNavigate("member-register")}
            className="btn-senior-primary w-full"
          >
            📝 新規利用者を登録する
          </button>
        </div>
      </div>
    </div>
  );
};

export default MemberSearchPage;
