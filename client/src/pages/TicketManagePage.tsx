// ========================================
// S-10 回数券管理表画面
// 発行済み回数券の一覧表示とステータス管理
// ========================================

import React, { useState, useEffect, useRef } from "react";
import type { Screen, Ticket, TicketStatus } from "../types";
import { TICKET_STATUS_LABELS } from "../types";
import { getAllTickets, updateTicketStatus, getTicketByBarcode } from "../db";

interface TicketManagePageProps {
  onNavigate: (screen: Screen) => void;
}

const STATUS_COLORS: Record<TicketStatus, string> = {
  available: "bg-green-100 text-green-700 border-green-200",
  issued:    "bg-blue-100 text-blue-700 border-blue-200",
  pending:   "bg-yellow-100 text-yellow-700 border-yellow-200",
  reviewing: "bg-purple-100 text-purple-700 border-purple-200",
};

const FEE_COLORS: Record<number, string> = {
  100: "bg-orange-100 text-orange-700",
  200: "bg-blue-100 text-blue-700",
  300: "bg-red-100 text-red-700",
};

const TicketManagePage: React.FC<TicketManagePageProps> = ({ onNavigate }) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filterStatus, setFilterStatus] = useState<TicketStatus | "all">("all");
  const [filterFee, setFilterFee] = useState<number | "all">("all");
  const [scanInput, setScanInput] = useState("");
  const [scanResult, setScanResult] = useState<{ ticket: Ticket; msg: string; type: "ok" | "warn" | "error" } | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState("");
  const scanRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    setLoading(true);
    const all = await getAllTickets();
    setTickets(all);
    setLoading(false);
  };

  const filtered = tickets.filter((t) => {
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterFee !== "all" && t.fee_unit !== filterFee) return false;
    return true;
  });

  const handleScan = async (value: string) => {
    const id = value.trim().toUpperCase();
    if (!id) return;
    setScanInput("");

    const ticket = await getTicketByBarcode(id);
    if (!ticket) {
      setScanResult({ ticket: null as any, msg: `バーコード「${id}」は登録されていません`, type: "error" });
      return;
    }
    // ステータスに応じたメッセージとタイプを設定
    let msg = "";
    let type: "ok" | "warn" | "error" = "ok";
    switch (ticket.status) {
      case "issued":
        msg = `✅ バーコード「${id}」は有効です（住民保持中）`;
        type = "ok";
        break;
      case "available":
        msg = `⚠️ バーコード「${id}」は未払い出し状態です（チェックイン不可）`;
        type = "warn";
        break;
      case "pending":
        msg = `⚠️ バーコード「${id}」は回収済みです（使用済み）`;
        type = "warn";
        break;
      case "reviewing":
        msg = `⚠️ バーコード「${id}」は承認待ち中です（処理中）`;
        type = "warn";
        break;
    }
    setScanResult({ ticket, msg, type });
    // 該当チケットが見えるようにフィルターをリセット
    setFilterStatus("all");
    setFilterFee("all");
  };

  const handleStatusChange = async (barcodeId: string, newStatus: TicketStatus) => {
    try {
      await updateTicketStatus(barcodeId, newStatus);
      await loadTickets();
      setActionMsg(`ステータスを「${TICKET_STATUS_LABELS[newStatus]}」に更新しました`);
      setTimeout(() => setActionMsg(""), 2000);
    } catch (e) {
      setActionMsg("更新に失敗しました");
    }
  };

  const counts = {
    all: tickets.length,
    available: tickets.filter((t) => t.status === "available").length,
    issued: tickets.filter((t) => t.status === "issued").length,
    pending: tickets.filter((t) => t.status === "pending").length,
    reviewing: tickets.filter((t) => t.status === "reviewing").length,
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-4xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* バーコードスキャン検索 */}
        <div className="card-senior">
          <h2 className="section-title">バーコードで検索</h2>
          <div className="flex gap-3">
            <input
              ref={scanRef}
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") handleScan(scanInput); }}
              placeholder="バーコードをスキャンまたは入力..."
              className="flex-1 border-2 border-gray-300 rounded-xl px-4 py-3 text-lg font-mono focus:border-orange-400 focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={() => handleScan(scanInput)}
              className="btn-senior-primary px-5"
            >
              検索
            </button>
          </div>
          {scanResult && (
            <div className={`mt-3 p-3 rounded-xl border text-base font-bold ${
              scanResult.type === "ok" ? "bg-green-50 border-green-200 text-green-700" :
              scanResult.type === "warn" ? "bg-yellow-50 border-yellow-200 text-yellow-700" :
              "bg-red-50 border-red-200 text-red-700"
            }`}>
              {scanResult.msg}
              {scanResult.ticket && (
                <span className="ml-2 font-normal text-sm">
                  — {scanResult.ticket.member_name ?? "未払い出し"} /
                  {scanResult.ticket.fee_unit}円 /
                  {TICKET_STATUS_LABELS[scanResult.ticket.status]}
                </span>
              )}
            </div>
          )}
        </div>

        {/* ステータス集計 */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["available", "issued", "pending", "reviewing"] as TicketStatus[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(filterStatus === s ? "all" : s)}
              className={`rounded-xl p-3 text-center border-2 transition-all ${
                filterStatus === s
                  ? STATUS_COLORS[s] + " border-current shadow-md scale-[1.02]"
                  : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"
              }`}
            >
              <p className="text-2xl font-bold">{counts[s]}</p>
              <p className="text-xs font-bold mt-0.5">{TICKET_STATUS_LABELS[s]}</p>
            </button>
          ))}
        </div>

        {/* フィルター */}
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-sm font-bold text-gray-600">金額：</span>
          {(["all", 100, 200, 300] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilterFee(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold border transition-all ${
                filterFee === f
                  ? "bg-orange-500 text-white border-orange-500"
                  : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
              }`}
            >
              {f === "all" ? "すべて" : `${f}円`}
            </button>
          ))}
          <span className="ml-auto text-sm text-gray-500">{filtered.length}件表示</span>
        </div>

        {/* アクションメッセージ */}
        {actionMsg && (
          <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-green-700 font-bold text-base">
            ✅ {actionMsg}
          </div>
        )}

        {/* 回数券一覧 */}
        {loading ? (
          <div className="card-senior text-center py-8 text-gray-400 text-lg">読み込み中...</div>
        ) : filtered.length === 0 ? (
          <div className="card-senior text-center py-8 text-gray-400 text-lg">
            該当する回数券がありません
          </div>
        ) : (
          <div className="card-senior overflow-x-auto p-0">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-gray-600">
                  <th className="border border-gray-200 px-3 py-2 text-left">バーコードID</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">No.</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">金額</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">ステータス</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">利用者名</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">使用日時</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr
                    key={t.barcode_id}
                    className={`hover:bg-gray-50 ${
                      scanResult?.ticket?.barcode_id === t.barcode_id ? "bg-yellow-50" : "bg-white"
                    }`}
                  >
                    <td className="border border-gray-200 px-3 py-2 font-mono text-xs">{t.barcode_id}</td>
                    <td className="border border-gray-200 px-2 py-2 text-center text-gray-500">{t.serial_no}</td>
                    <td className="border border-gray-200 px-2 py-2 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${FEE_COLORS[t.fee_unit]}`}>
                        {t.fee_unit}円
                      </span>
                    </td>
                    <td className="border border-gray-200 px-2 py-2 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold border ${STATUS_COLORS[t.status]}`}>
                        {TICKET_STATUS_LABELS[t.status]}
                      </span>
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-sm">
                      {t.member_name ?? <span className="text-gray-400">—</span>}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-xs text-gray-500">
                      {t.used_at ?? "—"}
                    </td>
                    <td className="border border-gray-200 px-2 py-2 text-center">
                      <select
                        value={t.status}
                        onChange={(e) => handleStatusChange(t.barcode_id, e.target.value as TicketStatus)}
                        className="text-xs border border-gray-300 rounded-lg px-1 py-1 bg-white focus:outline-none focus:border-orange-400"
                      >
                        {(["available", "issued", "pending", "reviewing"] as TicketStatus[]).map((s) => (
                          <option key={s} value={s}>{TICKET_STATUS_LABELS[s]}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TicketManagePage;
