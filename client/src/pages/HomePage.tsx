// ========================================
// ホーム画面
// 3つの主要機能へのメニューカード
// ========================================

import React from "react";
import type { Screen } from "../types";

interface HomePageProps {
  onNavigate: (screen: Screen) => void;
}

const MENU_ITEMS = [
  {
    screen: "usage-checkin" as Screen,
    emoji: "✅",
    title: "チェックイン（都度利用）",
    description: "利用者を検索して料金を受け取る",
    color: "from-orange-400 to-orange-600",
    textColor: "text-white",
    shadow: "shadow-orange-200",
  },
  {
    screen: "ticket-issue" as Screen,
    emoji: "🎫",
    title: "回数券発行",
    description: "ばら売り（1枚）または11枚綴り",
    color: "from-purple-400 to-purple-600",
    textColor: "text-white",
    shadow: "shadow-purple-200",
  },
  {
    screen: "member-search" as Screen,
    emoji: "🔍",
    title: "利用者を探す",
    description: "名前で検索・情報確認",
    color: "from-blue-400 to-blue-600",
    textColor: "text-white",
    shadow: "shadow-blue-200",
  },
  {
    screen: "member-register" as Screen,
    emoji: "📝",
    title: "新規登録",
    description: "新しい利用者を登録",
    color: "from-green-400 to-green-600",
    textColor: "text-white",
    shadow: "shadow-green-200",
  },
];

const ADMIN_ITEM = {
  screen: "admin-menu" as Screen,
  emoji: "⚙️",
  title: "管理者メニュー",
  description: "月次報告書・回数券管理・USB連携",
};

const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-orange-50 to-white">
      <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-6">

        {/* ウェルカムメッセージ */}
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-700">
            ようこそ！
          </p>
          <p className="text-base text-gray-500 mt-1">
            下のボタンから操作を選んでください
          </p>
        </div>

        {/* メニューカード */}
        <div className="flex flex-col gap-4">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.screen}
              type="button"
              onClick={() => onNavigate(item.screen)}
              className={`
                w-full rounded-2xl p-6
                bg-gradient-to-r ${item.color}
                ${item.textColor}
                shadow-xl ${item.shadow}
                flex items-center gap-5
                transition-all duration-150
                hover:scale-[1.02] hover:shadow-2xl
                active:scale-[0.98]
                text-left
              `}
            >
              <span className="text-6xl flex-shrink-0">{item.emoji}</span>
              <div>
                <p className="text-2xl font-bold">{item.title}</p>
                <p className="text-base opacity-90 mt-1">{item.description}</p>
              </div>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-8 h-8 ml-auto opacity-70 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ))}
        </div>

        {/* 管理者メニューボタン（目立たないスタイル） */}
        <div className="border-t border-gray-200 pt-4">
          <button
            type="button"
            onClick={() => onNavigate(ADMIN_ITEM.screen)}
            className="w-full rounded-xl px-4 py-3 bg-gray-100 hover:bg-gray-200 active:bg-gray-300 border border-gray-200 flex items-center gap-3 transition-all duration-150"
          >
            <span className="text-2xl flex-shrink-0">{ADMIN_ITEM.emoji}</span>
            <div className="text-left">
              <p className="text-base font-bold text-gray-600">{ADMIN_ITEM.title}</p>
              <p className="text-xs text-gray-400">{ADMIN_ITEM.description}</p>
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5 ml-auto text-gray-400 flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* フッター */}
        <div className="text-center mt-2">
          <p className="text-sm text-gray-400">
            シニアジム 受付システム　v0.4.0
          </p>
          <p className="text-xs text-gray-300 mt-1">
            ※ このプレビューはデモ版です。データはブラウザに保存されます。
          </p>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
