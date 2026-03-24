// ========================================
// S-08 管理者メニュー画面
// PINコード認証後に管理機能へのナビゲーションを提供する
// 健康福祉課アプリもここから起動する
// ========================================

import React, { useState } from "react";
import type { Screen } from "../types";
import HealthApp from "../HealthApp";

interface AdminMenuPageProps {
  onNavigate: (screen: Screen) => void;
}

const DEFAULT_PIN = "0000";
const STORED_PIN_KEY = "senior_gym_admin_pin";

function getStoredPin(): string {
  return localStorage.getItem(STORED_PIN_KEY) ?? DEFAULT_PIN;
}

const ADMIN_MENU_ITEMS = [
  {
    screen: "admin-member" as Screen,
    emoji: "👥",
    title: "利用者管理",
    description: "新規登録・情報編集・削除",
    color: "from-orange-500 to-orange-700",
    shadow: "shadow-orange-200",
  },
  {
    screen: "monthly-report" as Screen,
    emoji: "📊",
    title: "月次報告書・USB出力",
    description: "報告書生成・回収回数券のUSB出力をまとめて実施",
    color: "from-blue-500 to-blue-700",
    shadow: "shadow-blue-200",
  },
  {
    screen: "ticket-manage" as Screen,
    emoji: "🗂️",
    title: "回数券管理表",
    description: "発行済み回数券の一覧・ステータス確認",
    color: "from-indigo-500 to-indigo-700",
    shadow: "shadow-indigo-200",
  },
  {
    screen: "ticket-print" as Screen,
    emoji: "🖨️",
    title: "回数券印刷",
    description: "新規回数券を登録してPDF出力",
    color: "from-purple-500 to-purple-700",
    shadow: "shadow-purple-200",
  },
  {
    screen: "usb-import" as Screen,
    emoji: "📥",
    title: "USB取込（承認済データ）",
    description: "健康福祉課の承認済データを取り込む",
    color: "from-green-500 to-green-700",
    shadow: "shadow-green-200",
  },
  {
    screen: "admin-health" as Screen,
    emoji: "🏥",
    title: "健康福祉課（照合システム）",
    description: "USB取込・バーコード照合・承認データ出力",
    color: "from-teal-500 to-teal-700",
    shadow: "shadow-teal-200",
  },
];

const AdminMenuPage: React.FC<AdminMenuPageProps> = ({ onNavigate }) => {
  const [pin, setPin] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState("");
  const [showChangePinModal, setShowChangePinModal] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [newPinConfirm, setNewPinConfirm] = useState("");
  const [pinChangeMsg, setPinChangeMsg] = useState("");
  const [showHealthApp, setShowHealthApp] = useState(false);

  const handlePinInput = (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError("");

    if (next.length === 4) {
      if (next === getStoredPin()) {
        setAuthenticated(true);
      } else {
        setTimeout(() => {
          setPin("");
          setError("PINコードが違います。もう一度入力してください。");
        }, 400);
      }
    }
  };

  const handlePinDelete = () => {
    setPin(pin.slice(0, -1));
    setError("");
  };

  const handleChangePinSave = () => {
    if (!/^\d{4}$/.test(newPin)) {
      setPinChangeMsg("4桁の数字を入力してください");
      return;
    }
    if (newPin !== newPinConfirm) {
      setPinChangeMsg("PINコードが一致しません");
      return;
    }
    localStorage.setItem(STORED_PIN_KEY, newPin);
    setPinChangeMsg("PINコードを変更しました");
    setTimeout(() => {
      setShowChangePinModal(false);
      setNewPin("");
      setNewPinConfirm("");
      setPinChangeMsg("");
    }, 1200);
  };

  const handleMenuClick = (screen: Screen) => {
    if (screen === "admin-health") {
      setShowHealthApp(true);
    } else {
      onNavigate(screen);
    }
  };

  // 健康福祉課アプリを全画面表示
  if (showHealthApp) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <HealthApp onExit={() => setShowHealthApp(false)} />
      </div>
    );
  }

  // PIN入力画面
  if (!authenticated) {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-sm mx-auto w-full px-6 py-10 flex flex-col items-center gap-6">
          <div className="text-center">
            <div className="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center mx-auto mb-4">
              <span className="text-5xl">🔐</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-700">管理者認証</h2>
            <p className="text-base text-gray-500 mt-1">4桁のPINコードを入力してください</p>
          </div>

          {/* PIN表示 */}
          <div className="flex gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-3xl font-bold transition-all duration-150 ${
                  i < pin.length
                    ? "border-orange-400 bg-orange-50 text-orange-600"
                    : "border-gray-300 bg-white text-gray-300"
                }`}
              >
                {i < pin.length ? "●" : "○"}
              </div>
            ))}
          </div>

          {/* エラーメッセージ */}
          {error && (
            <p className="text-red-600 font-bold text-base text-center bg-red-50 px-4 py-2 rounded-lg border border-red-200">
              {error}
            </p>
          )}

          {/* テンキー */}
          <div className="grid grid-cols-3 gap-3 w-full max-w-xs">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handlePinInput(d)}
                className="h-16 rounded-xl bg-white border-2 border-gray-200 text-2xl font-bold text-gray-700 shadow-sm hover:bg-gray-50 active:bg-gray-100 transition-all"
              >
                {d}
              </button>
            ))}
            <div />
            <button
              type="button"
              onClick={() => handlePinInput("0")}
              className="h-16 rounded-xl bg-white border-2 border-gray-200 text-2xl font-bold text-gray-700 shadow-sm hover:bg-gray-50 active:bg-gray-100 transition-all"
            >
              0
            </button>
            <button
              type="button"
              onClick={handlePinDelete}
              className="h-16 rounded-xl bg-red-50 border-2 border-red-200 text-2xl font-bold text-red-500 shadow-sm hover:bg-red-100 active:bg-red-200 transition-all"
            >
              ⌫
            </button>
          </div>

          <p className="text-xs text-gray-400 text-center">
            ※ デフォルトPIN: 0000
          </p>
        </div>
      </div>
    );
  }

  // 認証済みメニュー画面
  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-gray-50 to-white">
      <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-5">

        {/* 認証済みバッジ */}
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
          <span className="text-green-600 text-xl">✅</span>
          <span className="text-green-700 font-bold text-base">管理者として認証済み</span>
          <button
            type="button"
            onClick={() => setShowChangePinModal(true)}
            className="ml-auto text-sm text-gray-500 underline hover:text-gray-700"
          >
            PIN変更
          </button>
        </div>

        {/* メニューカード */}
        <div className="flex flex-col gap-4">
          {ADMIN_MENU_ITEMS.map((item) => (
            <button
              key={item.screen}
              type="button"
              onClick={() => handleMenuClick(item.screen)}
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

      {/* PIN変更モーダル */}
      {showChangePinModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm">
            <h3 className="text-xl font-bold text-gray-700 mb-4">PINコードを変更</h3>
            <div className="flex flex-col gap-3">
              <div>
                <label className="form-label">新しいPIN（4桁）</label>
                <input
                  type="password"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                  className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-xl text-center tracking-widest"
                  placeholder="0000"
                />
              </div>
              <div>
                <label className="form-label">確認（再入力）</label>
                <input
                  type="password"
                  maxLength={4}
                  value={newPinConfirm}
                  onChange={(e) => setNewPinConfirm(e.target.value.replace(/\D/g, ""))}
                  className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-xl text-center tracking-widest"
                  placeholder="0000"
                />
              </div>
              {pinChangeMsg && (
                <p className={`text-base font-bold text-center ${pinChangeMsg.includes("変更しました") ? "text-green-600" : "text-red-600"}`}>
                  {pinChangeMsg}
                </p>
              )}
            </div>
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => { setShowChangePinModal(false); setNewPin(""); setNewPinConfirm(""); setPinChangeMsg(""); }}
                className="btn-senior-outline flex-1"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleChangePinSave}
                className="btn-senior-primary flex-1"
              >
                変更する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMenuPage;
