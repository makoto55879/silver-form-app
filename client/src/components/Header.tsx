// ========================================
// アプリヘッダーコンポーネント
// ========================================

import React from "react";
import type { Screen } from "../types";

interface HeaderProps {
  currentScreen: Screen;
  onNavigate: (screen: Screen) => void;
}

const SCREEN_TITLES: Record<Screen, string> = {
  "home": "シニアジム 受付システム",
  "member-search": "利用者を探す",
  "member-detail": "利用者情報",
  "member-register": "新規利用者を登録",
  "member-edit": "利用者情報を編集",
  "usage-checkin": "チェックイン",
  "ticket-issue": "回数券発行",
  // 管理者画面
  "admin-menu": "管理者メニュー",
  "admin-member": "利用者管理",
  "admin-health": "健康福祉課（照合システム）",
  "monthly-report": "月次報告書生成",
  "ticket-manage": "回数券管理表",
  "ticket-print": "回数券印刷",
  "usb-export": "USB出力",
  "usb-import": "USB取込",
};

const Header: React.FC<HeaderProps> = ({ currentScreen, onNavigate }) => {
  const isHome = currentScreen === "home";

  return (
    <header className="bg-orange-500 text-white shadow-lg flex-shrink-0">
      <div className="flex items-center h-16 px-4 gap-3">
        {/* 戻るボタン（ホーム以外） */}
        {!isHome && (
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center justify-center w-10 h-10 rounded-full
                       bg-white/20 hover:bg-white/30 active:bg-white/40
                       transition-colors duration-100 flex-shrink-0"
            aria-label="ホームに戻る"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        )}

        {/* タイトル */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {isHome && (
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <span className="text-2xl">🏋️</span>
            </div>
          )}
          <h1 className="text-xl font-bold truncate">
            {SCREEN_TITLES[currentScreen]}
          </h1>
        </div>

        {/* ホーム画面のみ：現在時刻表示 */}
        {isHome && <ClockDisplay />}
      </div>
    </header>
  );
};

/** リアルタイム時計コンポーネント */
const ClockDisplay: React.FC = () => {
  const [time, setTime] = React.useState(() =>
    new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })
  );

  React.useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="text-right flex-shrink-0">
      <div className="text-2xl font-bold tabular-nums">{time}</div>
      <div className="text-xs opacity-80">
        {new Date().toLocaleDateString("ja-JP", { month: "long", day: "numeric", weekday: "short" })}
      </div>
    </div>
  );
};

export default Header;
