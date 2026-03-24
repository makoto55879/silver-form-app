// ========================================
// メインアプリコンポーネント（Webプレビュー版）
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
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-100 overflow-hidden">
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
        <SeniorApp />
      </TooltipProvider>
    </ThemeProvider>
  );
}
