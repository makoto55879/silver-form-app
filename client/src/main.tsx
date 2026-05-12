import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { initDb } from "./db";

// アプリ起動時にDB初期化（SQLiteテーブル作成 + 初期データ投入）
initDb().catch((err) => {
  console.error("[DB] 初期化エラー:", err);
});

createRoot(document.getElementById("root")!).render(<App />);
