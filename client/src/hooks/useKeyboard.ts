// ========================================
// タッチキーボード制御フック（Web版）
// Tauriアプリ版ではWindowsタッチキーボードを起動するが、
// Webプレビュー版では何もしない（ブラウザが自動処理）
// ========================================

import { useCallback } from "react";

export function useKeyboardFocus() {
  const handleFocus = useCallback(() => {
    // Web版：ブラウザが自動的にソフトウェアキーボードを表示する
  }, []);

  return { handleFocus };
}
