// ========================================
// S-11 回数券バーコード印刷画面
// 新規回数券を登録し、A4・18枚/ページのレイアウトでPDF出力する
// ========================================

import React, { useState } from "react";
import type { Screen, Ticket } from "../types";
import { registerTicketsBatch } from "../db";

interface TicketPrintPageProps {
  onNavigate: (screen: Screen) => void;
}

interface FeeConfig {
  feeUnit: 100 | 200 | 300;
  count: number;
  enabled: boolean;
}

const TicketPrintPage: React.FC<TicketPrintPageProps> = ({ onNavigate }) => {
  const [configs, setConfigs] = useState<FeeConfig[]>([
    { feeUnit: 100, count: 11, enabled: true },
    { feeUnit: 200, count: 11, enabled: false },
    { feeUnit: 300, count: 11, enabled: false },
  ]);
  const [step, setStep] = useState<"config" | "preview" | "done">("config");
  const [registeredTickets, setRegisteredTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const totalCount = configs.filter((c) => c.enabled).reduce((s, c) => s + c.count, 0);

  const updateConfig = (idx: number, partial: Partial<FeeConfig>) => {
    setConfigs((prev) => prev.map((c, i) => (i === idx ? { ...c, ...partial } : c)));
  };

  const handleRegisterAndPreview = async () => {
    const enabled = configs.filter((c) => c.enabled && c.count > 0);
    if (enabled.length === 0) {
      setMsg("少なくとも1種類の金額を選択してください");
      return;
    }
    setLoading(true);
    setMsg("");
    const all: Ticket[] = [];
    for (const cfg of enabled) {
      const tickets = await registerTicketsBatch(cfg.feeUnit, cfg.count);
      all.push(...tickets);
    }
    setRegisteredTickets(all);
    setStep("preview");
    setLoading(false);
  };

  const handlePrint = () => {
    window.print();
    setStep("done");
  };

  const handleReset = () => {
    setStep("config");
    setRegisteredTickets([]);
    setMsg("");
  };

  // 完了画面
  if (step === "done") {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
        <div className="max-w-lg mx-auto w-full px-6 py-12 flex flex-col items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-green-100 flex items-center justify-center">
            <span className="text-5xl">✅</span>
          </div>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-700">印刷完了</h2>
            <p className="text-lg text-gray-500 mt-2">
              {registeredTickets.length}枚の回数券をDBに登録しました
            </p>
          </div>
          <div className="flex flex-col gap-3 w-full">
            <button type="button" onClick={handleReset} className="btn-senior-primary w-full">
              続けて印刷する
            </button>
            <button type="button" onClick={() => onNavigate("admin-menu")} className="btn-senior-outline w-full">
              管理者メニューへ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  // プレビュー画面
  if (step === "preview") {
    // A4・18枚/ページのグリッドレイアウト
    const pages: Ticket[][] = [];
    for (let i = 0; i < registeredTickets.length; i += 18) {
      pages.push(registeredTickets.slice(i, i + 18));
    }

    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-100">
        {/* 操作バー（印刷時は非表示） */}
        <div className="print:hidden sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
          <button type="button" onClick={handleReset} className="btn-senior-outline px-4 py-2 text-base">
            ← 設定に戻る
          </button>
          <div className="flex-1 text-center">
            <span className="font-bold text-gray-700">
              {registeredTickets.length}枚 / {pages.length}ページ
            </span>
            <span className="text-sm text-gray-500 ml-2">（A4・18枚/ページ）</span>
          </div>
          <button type="button" onClick={handlePrint} className="btn-senior-primary px-6 py-2 text-base">
            🖨️ 印刷する
          </button>
        </div>

        {/* 印刷プレビュー */}
        <div className="p-4 flex flex-col gap-6">
          {pages.map((page, pi) => (
            <div
              key={pi}
              className="bg-white shadow-lg mx-auto"
              style={{ width: "210mm", minHeight: "297mm", padding: "8mm" }}
            >
              <div
                className="grid gap-0"
                style={{ gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(6, 1fr)" }}
              >
                {page.map((ticket) => (
                  <TicketCard key={ticket.barcode_id} ticket={ticket} />
                ))}
                {/* 空白セル */}
                {Array.from({ length: 18 - page.length }).map((_, i) => (
                  <div key={`empty-${i}`} className="border border-dashed border-gray-200" style={{ minHeight: "44mm" }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 設定画面
  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-lg mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* 金額種別選択 */}
        <div className="card-senior">
          <h2 className="section-title">金額種別と印刷枚数</h2>
          <div className="flex flex-col gap-4">
            {configs.map((cfg, idx) => (
              <div
                key={cfg.feeUnit}
                className={`rounded-xl border-2 p-4 transition-all ${
                  cfg.enabled ? "border-orange-400 bg-orange-50" : "border-gray-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateConfig(idx, { enabled: !cfg.enabled })}
                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold transition-all ${
                      cfg.enabled
                        ? "bg-orange-500 border-orange-500 text-white"
                        : "bg-white border-gray-300 text-gray-400"
                    }`}
                  >
                    {cfg.enabled ? "✓" : ""}
                  </button>
                  <span className="text-xl font-bold text-gray-700">{cfg.feeUnit}円 回数券</span>
                </div>
                {cfg.enabled && (
                  <div className="mt-3 flex items-center gap-3">
                    <label className="text-base font-bold text-gray-600">印刷枚数：</label>
                    <button
                      type="button"
                      onClick={() => updateConfig(idx, { count: Math.max(1, cfg.count - 1) })}
                      className="dial-btn w-10 h-10 text-xl"
                    >
                      −
                    </button>
                    <span className="dial-value text-2xl min-w-[60px]">{cfg.count}</span>
                    <button
                      type="button"
                      onClick={() => updateConfig(idx, { count: Math.min(99, cfg.count + 1) })}
                      className="dial-btn w-10 h-10 text-xl"
                    >
                      ＋
                    </button>
                    <span className="text-base text-gray-500">枚</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 合計確認 */}
        <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4 text-center">
          <p className="text-base text-orange-600 font-bold">合計印刷枚数</p>
          <p className="text-5xl font-bold text-orange-700 mt-1">{totalCount}</p>
          <p className="text-base text-orange-500">枚（{Math.ceil(totalCount / 18)}ページ）</p>
        </div>

        {msg && (
          <p className="text-red-600 font-bold text-base bg-red-50 rounded-xl px-4 py-3 border border-red-200">
            {msg}
          </p>
        )}

        <button
          type="button"
          onClick={handleRegisterAndPreview}
          disabled={loading || totalCount === 0}
          className="btn-senior-primary w-full"
        >
          {loading ? "登録中..." : "DBに登録してプレビューへ"}
        </button>
        <p className="text-xs text-gray-400 text-center">
          ※ 「DBに登録してプレビューへ」ボタンを押すと回数券がDBに登録されます。
          印刷せずに戻った場合も登録は完了しています。
        </p>
      </div>
    </div>
  );
};

/** 1枚の回数券カードコンポーネント */
const TicketCard: React.FC<{ ticket: Ticket }> = ({ ticket }) => {
  return (
    <div
      className="border border-gray-400 flex flex-col items-center justify-center p-1 text-center"
      style={{ minHeight: "44mm" }}
    >
      {/* バーコード（SVG疑似表現） */}
      <div className="w-full flex justify-center mb-1">
        <div
          className="bg-black"
          style={{
            width: "80%",
            height: "24px",
            backgroundImage: "repeating-linear-gradient(90deg, black 0px, black 2px, white 2px, white 4px)",
          }}
        />
      </div>
      <p className="text-xs font-bold leading-tight">日高村高齢者健康センター</p>
      <p className="text-base font-bold leading-tight">{ticket.fee_unit}円 回数券</p>
      <p className="text-xs leading-tight text-gray-600">高岡郡 日高村長</p>
      <p className="text-xs leading-tight text-gray-600">松岡 一宏</p>
      <div className="flex items-center justify-between w-full px-1 mt-0.5">
        <p className="text-xs text-gray-500">（再発行は致しません）</p>
        <p className="text-xs font-mono font-bold">{ticket.barcode_id}</p>
      </div>
    </div>
  );
};

export default TicketPrintPage;
