// ========================================
// 健康福祉課アプリ メインコンポーネント
// ========================================

import React, { useState } from "react";
import type { HealthScreen } from "./healthTypes";
import { HEALTH_SCREEN_TITLES } from "./healthTypes";
import HealthHomePage from "./pages/health/HealthHomePage";
import HealthUsbImportPage from "./pages/health/HealthUsbImportPage";
import HealthVerifyPage from "./pages/health/HealthVerifyPage";
import HealthReportPage from "./pages/health/HealthReportPage";
import HealthUsbExportPage from "./pages/health/HealthUsbExportPage";

interface HealthAppState {
  screen: HealthScreen;
  sessionId?: string;
}

interface HealthAppProps {
  onExit?: () => void;
}

const HealthApp: React.FC<HealthAppProps> = ({ onExit }) => {
  const [state, setState] = useState<HealthAppState>({ screen: "h-home" });

  const navigate = (screen: HealthScreen, sessionId?: string) => {
    setState({ screen, sessionId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isHome = state.screen === "h-home";

  const renderScreen = () => {
    switch (state.screen) {
      case "h-home":
        return <HealthHomePage onNavigate={navigate} />;
      case "h-usb-import":
        return <HealthUsbImportPage onNavigate={navigate} />;
      case "h-verify":
        return <HealthVerifyPage onNavigate={navigate} initialSessionId={state.sessionId} />;
      case "h-report":
        return <HealthReportPage onNavigate={navigate} />;
      case "h-usb-export":
        return <HealthUsbExportPage onNavigate={navigate} initialSessionId={state.sessionId} />;
      default:
        return <HealthHomePage onNavigate={navigate} />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-100 overflow-hidden">
      {/* ヘッダー */}
      <header className="bg-teal-600 text-white shadow-lg flex-shrink-0">
        <div className="flex items-center h-16 px-4 gap-3">
          {/* 戻るボタン */}
          {!isHome ? (
            <button
              type="button"
              onClick={() => navigate("h-home")}
              className="flex items-center justify-center w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 active:bg-white/40 transition-colors duration-100 flex-shrink-0"
              aria-label="ホームに戻る"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          ) : onExit ? (
            <button
              type="button"
              onClick={onExit}
              className="flex items-center justify-center w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 active:bg-white/40 transition-colors duration-100 flex-shrink-0"
              aria-label="管理者メニューに戻る"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          ) : null}

          {/* タイトル */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {isHome && (
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl">🏥</span>
              </div>
            )}
            <h1 className="text-xl font-bold truncate">
              {HEALTH_SCREEN_TITLES[state.screen]}
            </h1>
          </div>

          {/* 時計 */}
          {isHome && <HealthClockDisplay />}
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        {renderScreen()}
      </main>
    </div>
  );
};

const HealthClockDisplay: React.FC = () => {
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

export default HealthApp;
