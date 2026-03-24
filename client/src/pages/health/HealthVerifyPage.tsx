// ========================================
// H-03 健康福祉課アプリ バーコード照合画面
// 回数券バーコードをスキャンして照合する
// 照合済み欄はチェックマーク・色付けで進捗を可視化する
// ========================================

import React, { useState, useEffect, useRef } from "react";
import type { HealthScreen, HealthSession, HealthTicketEntry, VerifyStatus } from "../../healthTypes";
import { VERIFY_STATUS_LABELS } from "../../healthTypes";
import { getAllSessions, getSessionById, scanBarcode, getSessionProgress } from "../../healthDb";

interface HealthVerifyPageProps {
  onNavigate: (screen: HealthScreen, sessionId?: string) => void;
  initialSessionId?: string;
}

const STATUS_ROW_COLORS: Record<VerifyStatus, string> = {
  pending:   "bg-white",
  ok:        "bg-green-50",
  not_found: "bg-red-50",
  duplicate: "bg-yellow-50",
};

const STATUS_BADGE_COLORS: Record<VerifyStatus, string> = {
  pending:   "bg-gray-100 text-gray-500",
  ok:        "bg-green-100 text-green-700",
  not_found: "bg-red-100 text-red-700",
  duplicate: "bg-yellow-100 text-yellow-700",
};

const HealthVerifyPage: React.FC<HealthVerifyPageProps> = ({ onNavigate, initialSessionId }) => {
  const [sessions, setSessions] = useState<HealthSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId ?? "");
  const [session, setSession] = useState<HealthSession | null>(null);
  const [scanInput, setScanInput] = useState("");
  const [lastScanResult, setLastScanResult] = useState<{
    status: VerifyStatus;
    entry: HealthTicketEntry | null;
    barcodeId: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState<VerifyStatus | "all">("all");
  const scanRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getAllSessions().then((all) => {
      setSessions(all);
      if (!selectedSessionId && all.length > 0) {
        setSelectedSessionId(all[0].session_id);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedSessionId) {
      getSessionById(selectedSessionId).then(setSession);
    }
  }, [selectedSessionId]);

  const progress = session ? getSessionProgress(session) : null;

  const filteredEntries = session?.entries.filter((e) => {
    if (filterStatus === "all") return true;
    return e.verify_status === filterStatus;
  }) ?? [];

  const handleScan = async (value: string) => {
    const id = value.trim().toUpperCase();
    if (!id || !selectedSessionId) return;
    setScanInput("");
    setLoading(true);

    const result = await scanBarcode(selectedSessionId, id);
    setLastScanResult({ status: result.status, entry: result.entry, barcodeId: id });

    // セッションを再読み込み
    const updated = await getSessionById(selectedSessionId);
    setSession(updated);
    setLoading(false);

    // スキャン入力にフォーカスを戻す
    setTimeout(() => scanRef.current?.focus(), 100);
  };

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
        <div className="max-w-lg mx-auto w-full px-6 py-12 flex flex-col items-center gap-6">
          <span className="text-6xl">📭</span>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-700">照合セッションがありません</h2>
            <p className="text-base text-gray-500 mt-2">
              先にUSBデータを取り込んでください
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("h-usb-import")}
            className="btn-senior-primary w-full bg-teal-600 hover:bg-teal-700"
          >
            USBデータ取込へ →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-4xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* セッション選択 */}
        <div className="card-senior">
          <h2 className="section-title">照合セッションを選択</h2>
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-lg font-bold text-gray-700 bg-white focus:border-teal-400 focus:outline-none"
          >
            {sessions.map((s) => (
              <option key={s.session_id} value={s.session_id}>
                {s.target_month}（{s.entries.length}枚 / 取込：{s.imported_at}）
              </option>
            ))}
          </select>
        </div>

        {/* 進捗バー */}
        {progress && (
          <div className="card-senior">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-gray-700">照合進捗</h2>
              <span className={`text-2xl font-bold ${
                progress.progressPercent === 100 ? "text-green-600" : "text-teal-600"
              }`}>
                {progress.progressPercent}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-6 overflow-hidden">
              <div
                className={`h-6 rounded-full transition-all duration-500 flex items-center justify-end pr-2 ${
                  progress.progressPercent === 100 ? "bg-green-500" : "bg-teal-500"
                }`}
                style={{ width: `${Math.max(progress.progressPercent, 3)}%` }}
              >
                {progress.progressPercent > 15 && (
                  <span className="text-white text-xs font-bold">
                    {progress.verified}/{progress.total}
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-3 mt-3 flex-wrap">
              <span className="text-sm bg-green-100 text-green-700 px-2 py-1 rounded-lg font-bold">
                ✅ 照合済み：{progress.verified}
              </span>
              <span className="text-sm bg-gray-100 text-gray-600 px-2 py-1 rounded-lg font-bold">
                ⬜ 未照合：{progress.pending}
              </span>
              {progress.notFound > 0 && (
                <span className="text-sm bg-red-100 text-red-700 px-2 py-1 rounded-lg font-bold">
                  ❌ 未登録：{progress.notFound}
                </span>
              )}
              {progress.duplicate > 0 && (
                <span className="text-sm bg-yellow-100 text-yellow-700 px-2 py-1 rounded-lg font-bold">
                  ⚠️ 重複：{progress.duplicate}
                </span>
              )}
            </div>
            {progress.progressPercent === 100 && (
              <div className="mt-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                <p className="text-green-700 font-bold text-base">
                  🎉 全件照合完了！USB出力が可能です
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("h-usb-export", selectedSessionId)}
                  className="mt-2 text-sm text-green-700 underline font-bold"
                >
                  承認データUSB出力へ →
                </button>
              </div>
            )}
          </div>
        )}

        {/* バーコードスキャン入力 */}
        <div className="card-senior">
          <h2 className="section-title">バーコードをスキャン</h2>
          <div className="flex gap-3">
            <input
              ref={scanRef}
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") handleScan(scanInput); }}
              placeholder="バーコードをスキャンまたは入力..."
              className="flex-1 border-2 border-gray-300 rounded-xl px-4 py-3 text-lg font-mono focus:border-teal-400 focus:outline-none"
              autoFocus
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => handleScan(scanInput)}
              disabled={loading || !scanInput}
              className="btn-senior-primary px-5 bg-teal-600 hover:bg-teal-700"
            >
              {loading ? "..." : "照合"}
            </button>
          </div>

          {/* スキャン結果 */}
          {lastScanResult && (
            <div className={`mt-3 p-4 rounded-xl border-2 text-base font-bold transition-all ${
              lastScanResult.status === "ok"
                ? "bg-green-50 border-green-400 text-green-700"
                : lastScanResult.status === "duplicate"
                ? "bg-yellow-50 border-yellow-400 text-yellow-700"
                : "bg-red-50 border-red-400 text-red-700"
            }`}>
              <div className="flex items-center gap-2">
                <span className="text-2xl">
                  {lastScanResult.status === "ok" ? "✅" :
                   lastScanResult.status === "duplicate" ? "⚠️" : "❌"}
                </span>
                <div>
                  <p>
                    {lastScanResult.status === "ok" && "照合OK！"}
                    {lastScanResult.status === "duplicate" && "重複スキャン（既に照合済みです）"}
                    {lastScanResult.status === "not_found" && "このバーコードは登録されていません"}
                  </p>
                  {lastScanResult.entry && (
                    <p className="text-sm font-normal mt-0.5">
                      {lastScanResult.entry.member_name} / {lastScanResult.entry.fee_unit}円 /
                      使用：{lastScanResult.entry.used_at}
                    </p>
                  )}
                  {lastScanResult.status === "not_found" && (
                    <p className="text-sm font-normal mt-0.5">
                      バーコードID: {lastScanResult.barcodeId}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* フィルター */}
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-sm font-bold text-gray-600">表示：</span>
          {(["all", "pending", "ok", "not_found", "duplicate"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold border transition-all ${
                filterStatus === s
                  ? "bg-teal-500 text-white border-teal-500"
                  : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
              }`}
            >
              {s === "all" ? "すべて" : VERIFY_STATUS_LABELS[s]}
            </button>
          ))}
          <span className="ml-auto text-sm text-gray-500">{filteredEntries.length}件</span>
        </div>

        {/* 回数券一覧（照合状態付き） */}
        {session && (
          <div className="card-senior overflow-x-auto p-0">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-gray-600">
                  <th className="border border-gray-200 px-2 py-2 text-center w-10">状態</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">バーコードID</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">利用者名</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">金額</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">使用日時</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">スキャン日時</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.barcode_id}
                    className={`${STATUS_ROW_COLORS[entry.verify_status]} hover:brightness-95 transition-all`}
                  >
                    <td className="border border-gray-200 px-2 py-2 text-center text-xl">
                      {entry.verify_status === "ok" ? "✅" :
                       entry.verify_status === "not_found" ? "❌" :
                       entry.verify_status === "duplicate" ? "⚠️" : "⬜"}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 font-mono text-xs">{entry.barcode_id}</td>
                    <td className="border border-gray-200 px-3 py-2 font-bold">{entry.member_name}</td>
                    <td className="border border-gray-200 px-2 py-2 text-center">
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-orange-100 text-orange-700">
                        {entry.fee_unit}円
                      </span>
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-xs text-gray-600">{entry.used_at}</td>
                    <td className="border border-gray-200 px-3 py-2 text-xs text-gray-500">
                      {entry.scanned_at ?? (
                        <span className="text-gray-300">—</span>
                      )}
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

export default HealthVerifyPage;
