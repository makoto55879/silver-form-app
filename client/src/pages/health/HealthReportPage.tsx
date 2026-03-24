// ========================================
// H-04 健康福祉課アプリ 報告書確認・印刷画面
// 照合結果の確認と報告書印刷
// ========================================

import React, { useState, useEffect } from "react";
import type { HealthScreen, HealthSession } from "../../healthTypes";
import { getAllSessions, getSessionProgress } from "../../healthDb";

interface HealthReportPageProps {
  onNavigate: (screen: HealthScreen, sessionId?: string) => void;
}

const HealthReportPage: React.FC<HealthReportPageProps> = ({ onNavigate }) => {
  const [sessions, setSessions] = useState<HealthSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [session, setSession] = useState<HealthSession | null>(null);
  const [printMsg, setPrintMsg] = useState("");

  useEffect(() => {
    getAllSessions().then((all) => {
      setSessions(all);
      if (all.length > 0) {
        setSelectedSessionId(all[0].session_id);
        setSession(all[0]);
      }
    });
  }, []);

  const handleSessionChange = (id: string) => {
    setSelectedSessionId(id);
    const s = sessions.find((s) => s.session_id === id) ?? null;
    setSession(s);
  };

  const handlePrint = () => {
    setPrintMsg("印刷ダイアログを開いています...");
    setTimeout(() => {
      window.print();
      setPrintMsg("");
    }, 300);
  };

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
        <div className="max-w-lg mx-auto w-full px-6 py-12 flex flex-col items-center gap-6">
          <span className="text-6xl">📭</span>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-700">照合セッションがありません</h2>
            <p className="text-base text-gray-500 mt-2">先にUSBデータを取り込んでください</p>
          </div>
          <button type="button" onClick={() => onNavigate("h-usb-import")} className="btn-senior-primary w-full bg-teal-600 hover:bg-teal-700">
            USBデータ取込へ →
          </button>
        </div>
      </div>
    );
  }

  const progress = session ? getSessionProgress(session) : null;

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-3xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* セッション選択 */}
        <div className="card-senior print:hidden">
          <h2 className="section-title">対象セッションを選択</h2>
          <select
            value={selectedSessionId}
            onChange={(e) => handleSessionChange(e.target.value)}
            className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-lg font-bold text-gray-700 bg-white focus:border-teal-400 focus:outline-none"
          >
            {sessions.map((s) => (
              <option key={s.session_id} value={s.session_id}>
                {s.target_month}（{s.entries.length}枚 / 取込：{s.imported_at}）
              </option>
            ))}
          </select>
        </div>

        {/* 進捗サマリー */}
        {progress && session && (
          <>
            <div className="card-senior">
              <h2 className="section-title">照合結果サマリー（{session.target_month}）</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <p className="text-xs font-bold text-gray-500">対象件数</p>
                  <p className="text-3xl font-bold text-gray-700 mt-1">{progress.total}</p>
                  <p className="text-xs text-gray-400">枚</p>
                </div>
                <div className="bg-green-50 rounded-xl p-3 text-center">
                  <p className="text-xs font-bold text-green-600">照合済み</p>
                  <p className="text-3xl font-bold text-green-700 mt-1">{progress.verified}</p>
                  <p className="text-xs text-green-500">枚</p>
                </div>
                <div className="bg-gray-100 rounded-xl p-3 text-center">
                  <p className="text-xs font-bold text-gray-500">未照合</p>
                  <p className="text-3xl font-bold text-gray-600 mt-1">{progress.pending}</p>
                  <p className="text-xs text-gray-400">枚</p>
                </div>
                <div className={`rounded-xl p-3 text-center ${progress.notFound > 0 ? "bg-red-50" : "bg-gray-50"}`}>
                  <p className={`text-xs font-bold ${progress.notFound > 0 ? "text-red-600" : "text-gray-500"}`}>未登録</p>
                  <p className={`text-3xl font-bold mt-1 ${progress.notFound > 0 ? "text-red-700" : "text-gray-400"}`}>{progress.notFound}</p>
                  <p className={`text-xs ${progress.notFound > 0 ? "text-red-500" : "text-gray-400"}`}>枚</p>
                </div>
              </div>

              {/* 進捗バー */}
              <div className="mt-4">
                <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                  <div
                    className={`h-4 rounded-full transition-all duration-500 ${
                      progress.progressPercent === 100 ? "bg-green-500" : "bg-teal-500"
                    }`}
                    style={{ width: `${progress.progressPercent}%` }}
                  />
                </div>
                <p className="text-right text-sm font-bold text-teal-700 mt-1">
                  {progress.progressPercent}% 完了
                </p>
              </div>

              {progress.pending > 0 && (
                <div className="mt-3 bg-orange-50 border border-orange-200 rounded-xl p-3">
                  <p className="text-orange-700 font-bold text-base">
                    ⚠️ {progress.pending}枚が未照合です
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate("h-verify", selectedSessionId)}
                    className="mt-1 text-sm text-orange-700 underline font-bold"
                  >
                    バーコード照合画面へ →
                  </button>
                </div>
              )}
            </div>

            {/* 照合一覧テーブル（報告書） */}
            <div className="card-senior overflow-x-auto">
              <h2 className="section-title">回数券照合一覧（{session.target_month}）</h2>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-200 px-2 py-2 text-center">No.</th>
                    <th className="border border-gray-200 px-2 py-2 text-center">状態</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">バーコードID</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">利用者名</th>
                    <th className="border border-gray-200 px-2 py-2 text-center">金額</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">使用日時</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">スキャン日時</th>
                  </tr>
                </thead>
                <tbody>
                  {session.entries.map((entry, idx) => (
                    <tr
                      key={entry.barcode_id}
                      className={`${
                        entry.verify_status === "ok" ? "bg-green-50" :
                        entry.verify_status === "not_found" ? "bg-red-50" :
                        entry.verify_status === "duplicate" ? "bg-yellow-50" :
                        "bg-white"
                      }`}
                    >
                      <td className="border border-gray-200 px-2 py-1.5 text-center text-gray-500">{idx + 1}</td>
                      <td className="border border-gray-200 px-2 py-1.5 text-center text-lg">
                        {entry.verify_status === "ok" ? "✅" :
                         entry.verify_status === "not_found" ? "❌" :
                         entry.verify_status === "duplicate" ? "⚠️" : "⬜"}
                      </td>
                      <td className="border border-gray-200 px-3 py-1.5 font-mono text-xs">{entry.barcode_id}</td>
                      <td className="border border-gray-200 px-3 py-1.5 font-bold">{entry.member_name}</td>
                      <td className="border border-gray-200 px-2 py-1.5 text-center">
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-orange-100 text-orange-700">
                          {entry.fee_unit}円
                        </span>
                      </td>
                      <td className="border border-gray-200 px-3 py-1.5 text-xs text-gray-600">{entry.used_at}</td>
                      <td className="border border-gray-200 px-3 py-1.5 text-xs text-gray-500">
                        {entry.scanned_at ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* 出力ボタン */}
        <div className="card-senior print:hidden">
          <h2 className="section-title">報告書の出力</h2>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handlePrint}
              className="btn-senior w-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-3"
            >
              <span className="text-2xl">🖨️</span>
              印刷する
            </button>
            {progress && progress.progressPercent === 100 && (
              <button
                type="button"
                onClick={() => onNavigate("h-usb-export", selectedSessionId)}
                className="btn-senior w-full bg-green-600 hover:bg-green-700 text-white flex items-center justify-center gap-3"
              >
                <span className="text-2xl">💾</span>
                承認データUSB出力へ進む →
              </button>
            )}
          </div>
          {printMsg && (
            <p className="mt-3 text-sm text-gray-600 bg-gray-50 rounded-lg p-3 border border-gray-200">
              {printMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default HealthReportPage;
