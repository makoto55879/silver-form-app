// ========================================
// キーボード起動ボタン（常駐フローティングボタン）
// ========================================
// 画面右下に常時表示される「⌨ キーボード」ボタン。
// クリックすると TabTip.exe を起動する。
//
// Tauriアプリ版: invoke("open_touch_keyboard") でRust側コマンドを呼び出す
// Webプレビュー版: ブラウザ上のため起動不可 → ツールチップで説明を表示
// ========================================

import React, { useState } from "react";

const IS_TAURI = typeof window !== "undefined" && !!(window as Window & { __TAURI__?: unknown }).__TAURI__;

const KeyboardButton: React.FC = () => {
  const [tooltip, setTooltip] = useState(false);
  const [feedback, setFeedback] = useState<"idle" | "launching" | "done" | "web">("idle");

  const handleClick = async () => {
    if (IS_TAURI) {
      // Tauriアプリ版: TabTip.exe を起動
      setFeedback("launching");
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const tauriCore = await import("@tauri-apps/api/core" as any);
        await tauriCore.invoke("open_touch_keyboard");
        setFeedback("done");
      } catch (e) {
        console.warn("キーボード起動失敗:", e);
        setFeedback("idle");
      } finally {
        setTimeout(() => setFeedback("idle"), 1500);
      }
    } else {
      // Webプレビュー版: 説明ツールチップを表示
      setFeedback("web");
      setTooltip(true);
      setTimeout(() => {
        setTooltip(false);
        setFeedback("idle");
      }, 4000);
    }
  };

  const buttonLabel = {
    idle:      "⌨ キーボード",
    launching: "⌨ 起動中...",
    done:      "✅ 起動しました",
    web:       "⌨ キーボード",
  }[feedback];

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2 print:hidden">
      {/* ツールチップ（Webプレビュー時） */}
      {tooltip && (
        <div className="bg-gray-800 text-white text-sm rounded-xl px-4 py-3 max-w-[260px] shadow-xl text-right leading-relaxed">
          <p className="font-bold mb-1">📱 Webプレビュー版のご案内</p>
          <p>実際のTauriアプリでは、このボタンで</p>
          <p className="font-mono text-xs bg-gray-700 rounded px-2 py-1 mt-1 break-all">TabTip.exe</p>
          <p className="mt-1">が起動します。</p>
        </div>
      )}

      {/* キーボード起動ボタン */}
      <button
        type="button"
        onClick={handleClick}
        aria-label="タッチキーボードを開く"
        className={`
          flex items-center gap-2
          px-5 py-3 rounded-2xl
          font-bold text-lg
          shadow-xl
          transition-all duration-150
          active:scale-95
          ${feedback === "done"
            ? "bg-green-600 text-white"
            : "bg-gray-800 hover:bg-gray-700 text-white"
          }
        `}
      >
        <span className="text-2xl leading-none">⌨</span>
        <span>{buttonLabel}</span>
      </button>
    </div>
  );
};

export default KeyboardButton;
