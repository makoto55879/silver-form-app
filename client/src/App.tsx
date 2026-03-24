// ========================================
// メインアプリコンポーネント（Webプレビュー版）
// 社協アプリ ⇔ 健康福祉課アプリ のタブ切り替え
// ========================================

import React, { useState } from "react";
import type { Screen } from "./types";
import Header from "./components/Header";
import HomePage from "./pages/HomePage";
import MemberSearchPage from "./pages/MemberSearchPage";
import MemberDetailPage from "./pages/MemberDetailPage";
import MemberFormPage from "./pages/MemberFormPage";
import CheckInPage from "./pages/CheckInPage";
import TicketIssuePage from "./pages/TicketIssuePage";
import AdminMenuPage from "./pages/AdminMenuPage";
import MonthlyReportPage from "./pages/MonthlyReportPage";
import TicketManagePage from "./pages/TicketManagePage";
import TicketPrintPage from "./pages/TicketPrintPage";
import UsbExportPage from "./pages/UsbExportPage";
import UsbImportPage from "./pages/UsbImportPage";
import AdminMemberPage from "./pages/AdminMemberPage";
import HealthApp from "./HealthApp";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "./contexts/ThemeContext";
import KeyboardButton from "./components/KeyboardButton";

type AppMode = "shakyou" | "health";

interface AppState {
  screen: Screen;
  memberId?: number;
}

function SeniorApp() {
  const [state, setState] = useState<AppState>({ screen: "home" });

  const navigate = (screen: Screen, memberId?: number) => {
    setState({ screen, memberId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderScreen = () => {
    switch (state.screen) {
      case "home":
        return <HomePage onNavigate={navigate} />;
      case "member-search":
        return <MemberSearchPage onNavigate={navigate} />;
      case "member-detail":
        if (!state.memberId) { navigate("member-search"); return null; }
        return <MemberDetailPage memberId={state.memberId} onNavigate={navigate} />;
      case "member-register":
        return <MemberFormPage mode="register" onNavigate={navigate} />;
      case "member-edit":
        if (!state.memberId) { navigate("member-search"); return null; }
        return <MemberFormPage mode="edit" memberId={state.memberId} onNavigate={navigate} />;
      case "usage-checkin":
        return <CheckInPage onNavigate={navigate} />;
      case "ticket-issue":
        return <TicketIssuePage onNavigate={navigate} />;
      // 管理者画面
      case "admin-menu":
        return <AdminMenuPage onNavigate={navigate} />;
      case "monthly-report":
        return <MonthlyReportPage onNavigate={navigate} />;
      case "ticket-manage":
        return <TicketManagePage onNavigate={navigate} />;
      case "ticket-print":
        return <TicketPrintPage onNavigate={navigate} />;
      case "usb-export":
        return <UsbExportPage onNavigate={navigate} />;
      case "usb-import":
        return <UsbImportPage onNavigate={navigate} />;
      case "admin-member":
        return <AdminMemberPage onNavigate={navigate} />;
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-100 overflow-hidden">
      <Header currentScreen={state.screen} onNavigate={navigate} />
      <main className="flex-1 overflow-hidden">
        {renderScreen()}
      </main>
      {/* タッチキーボード起動ボタン（常駐フローティング） */}
      <KeyboardButton />
    </div>
  );
}

export default function App() {
  const [appMode, setAppMode] = useState<AppMode>("shakyou");

  return (
    <ThemeProvider defaultTheme="light">
      <TooltipProvider>
        <Toaster />
        <div className="flex flex-col h-screen">
          {/* アプリ切り替えタブ */}
          <div className="flex-shrink-0 bg-gray-800 flex">
            <button
              type="button"
              onClick={() => setAppMode("shakyou")}
              className={`flex-1 py-2 text-sm font-bold transition-all ${
                appMode === "shakyou"
                  ? "bg-orange-500 text-white"
                  : "text-gray-400 hover:text-gray-200 hover:bg-gray-700"
              }`}
            >
              🏋️ 社協（シニアジム受付）
            </button>
            <div className="w-px bg-gray-600" />
            <button
              type="button"
              onClick={() => setAppMode("health")}
              className={`flex-1 py-2 text-sm font-bold transition-all ${
                appMode === "health"
                  ? "bg-teal-600 text-white"
                  : "text-gray-400 hover:text-gray-200 hover:bg-gray-700"
              }`}
            >
              🏥 健康福祉課（照合システム）
            </button>
          </div>

          {/* アプリ本体 */}
          <div className="flex-1 overflow-hidden">
            {appMode === "shakyou" ? <SeniorApp /> : <HealthApp />}
          </div>
        </div>
      </TooltipProvider>
    </ThemeProvider>
  );
}
