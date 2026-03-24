// ========================================
// H-01 健康福祉課アプリ ホーム画面
// ========================================

import React, { useEffect, useState } from "react";
import type { HealthScreen, HealthSession } from "../../healthTypes";
import { getAllSessions, getSessionProgress } from "../../healthDb";

interface HealthHomePageProps {
  onNavigate: (screen: HealthScreen, sessionId?: string) => void;
}

const MENU_ITEMS = [
  {
    screen: "h-usb-import" as HealthScreen,
    emoji: "📥",
    title: "USBデータ取込",
    description: "社協からのJSONファイルを読み込む",
    color: "from-teal-500 to-teal-700",
    shadow: "shadow-teal-200",
  },
  {
    screen: "h-verify" as HealthScreen,
    emoji: "🔍",
    title: "バーコード照合",
    description: "回数券バーコードをスキャンして照合",
    color: "from-blue-500 to-blue-700",
    shadow: "shadow-blue-200",
  },
  {
    screen: "h-report" as HealthScreen,
    emoji: "📋",
    title: "報告書確認・印刷",
    description: "照合結果を確認して報告書を印刷",
    color: "from-indigo-500 to-indigo-700",
    shadow: "shadow-indigo-200",
  },
  {
    screen: "h-usb-export" as HealthScreen,
    emoji: "💾",
    title: "承認データUSB出力",
    description: "照合済みデータをUSBへ書き出す",
    color: "from-green-500 to-green-700",
    shadow: "shadow-green-200",
  },
];

const HealthHomePage: React.FC<HealthHomePageProps> = ({ onNavigate }) => {
  const [sessions, setSessions] = useState<HealthSession[]>([]);

  useEffect(() => {
    getAllSessions().then(setSessions);
  }, []);

  const latestSession = sessions[0];
  const latestProgress = latestSession ? getSessionProgress(latestSession) : null;

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-teal-50 to-white">
      <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-6">

        {/* ウェルカムメッセージ */}
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-700">健康福祉課 照合システム</p>
          <p className="text-base text-gray-500 mt-1">下のボタンから操作を選んでください</p>
        </div>

        {/* 最新セッション状態 */}
        {latestSession && latestProgress && (
          <div
            className="bg-white rounded-2xl shadow-md border border-teal-100 p-4 cursor-pointer hover:shadow-lg transition-shadow"
            onClick={() => onNavigate("h-verify", latestSession.session_id)}
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-base font-bold text-teal-700">
                📊 最新セッション：{latestSession.target_month}
              </p>
              <span className="text-sm text-gray-500">{latestSession.imported_at}</span>
            </div>
            {/* 進捗バー */}
            <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
              <div
                className={`h-4 rounded-full transition-all duration-500 ${
                  latestProgress.progressPercent === 100
                    ? "bg-green-500"
                    : "bg-teal-500"
                }`}
                style={{ width: `${latestProgress.progressPercent}%` }}
              />
            </div>
            <div className="flex justify-between mt-2 text-sm">
              <span className="text-teal-700 font-bold">
                {latestProgress.verified} / {latestProgress.total} 枚照合済み
              </span>
              <span className={`font-bold ${
                latestProgress.progressPercent === 100 ? "text-green-600" : "text-teal-600"
              }`}>
                {latestProgress.progressPercent}%
              </span>
            </div>
            {latestProgress.pending > 0 && (
              <p className="text-sm text-orange-600 font-bold mt-1">
                ⚠️ 残り {latestProgress.pending} 枚が未照合です → タップして続ける
              </p>
            )}
            {latestProgress.progressPercent === 100 && (
              <p className="text-sm text-green-600 font-bold mt-1">
                ✅ 全件照合完了！USB出力が可能です
              </p>
            )}
          </div>
        )}

        {/* メニューカード */}
        <div className="flex flex-col gap-4">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.screen}
              type="button"
              onClick={() => onNavigate(item.screen)}
              className={`
                w-full rounded-2xl p-5
                bg-gradient-to-r ${item.color}
                text-white
                shadow-xl ${item.shadow}
                flex items-center gap-4
                transition-all duration-150
                hover:scale-[1.02] hover:shadow-2xl
                active:scale-[0.98]
                text-left
              `}
            >
              <span className="text-5xl flex-shrink-0">{item.emoji}</span>
              <div>
                <p className="text-xl font-bold">{item.title}</p>
                <p className="text-sm opacity-90 mt-0.5">{item.description}</p>
              </div>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-7 h-7 ml-auto opacity-70 flex-shrink-0"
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

        <p className="text-xs text-gray-400 text-center mt-2">
          ※ Webプレビュー版。データはブラウザに保存されます。
        </p>
      </div>
    </div>
  );
};

export default HealthHomePage;
