// ========================================
// メインアプリコンポーネント（Webプレビュー版）
// 社協（シニアジム受付）アプリ
// 健康福祉課アプリは管理者メニュー配下に移動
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
import UsbImportPage from "./pages/UsbImportPage";
import AdminMemberPage from "./pages/AdminMemberPage";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "./contexts/ThemeContext";
import KeyboardButton from "./components/KeyboardButton";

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
      case "usb-import":
        return <UsbImportPage onNavigate={navigate} />;
      case "admin-member":
        return <AdminMemberPage onNavigate={navigate} />;
      // 健康福祉課アプリは admin-health として管理者メニュー配下で表示
      case "admin-health":
        // AdminMenuPage 内で HealthApp を埋め込むため、ここは admin-menu にフォールバック
        return <AdminMenuPage onNavigate={navigate} />;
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
  return (
    <ThemeProvider defaultTheme="light">
      <TooltipProvider>
        <Toaster />
        <div className="flex flex-col h-screen">
          <SeniorApp />
        </div>
      </TooltipProvider>
    </ThemeProvider>
  );
}
