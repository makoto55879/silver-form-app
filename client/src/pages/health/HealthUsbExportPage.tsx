// ========================================
// H-05 健康福祉課アプリ 承認データUSB出力画面
// 照合済みデータをJSONファイルとしてUSBへ書き出す
// ========================================

import React, { useState, useEffect } from "react";
import type { HealthScreen, HealthSession } from "../../healthTypes";
import { getAllSessions, getSessionProgress, generateApprovedJson } from "../../healthDb";

interface HealthUsbExportPageProps {
  onNavigate: (screen: HealthScreen, sessionId?: string) => void;
  initialSessionId?: string;
}

const HealthUsbExportPage: React.FC<HealthUsbExportPageProps> = ({ onNavigate, initialSessionId }) => {
  const [sessions, setSessions] = useState<HealthSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId ?? "");
  const [session, setSession] = useState<HealthSession | null>(null);
  const [step, setStep] = useState<"select" | "done">("select");
  const [loading, setLoading] = useState(false);
  const [exportedCount, setExportedCount] = useState(0);

  useEffect(() => {
    getAllSessions().then((all) => {
      setSessions(all);
      if (!selectedSessionId && all.length > 0) {
        setSelectedSessionId(all[0].session_id);
        setSession(all[0]);
      } else if (selectedSessionId) {
        setSession(all.find((s) => s.session_id === selectedSessionId) ?? null);
      }
    });
  }, []);

  const handleSessionChange = (id: string) => {
    setSelectedSessionId(id);
    setSession(sessions.find((s) => s.session_id === id) ?? null);
  };

  const handleExport = async () => {
    if (!selectedSessionId) return;
    setLoading(true);

    const data = await generateApprovedJson(selectedSessionId);
    if (!data) {
      setLoading(false);
      return;
    }

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `approved_${data.target_month.replace("-", "")}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setExportedCount(data.approved_barcode_ids.length);
    setStep("done");
    setLoading(false);
  };

  const progress = session ? getSessionProgress(session) : null;

  if (step === "done") {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
        <div className="max-w-lg mx-auto w-full px-6 py-12 flex flex-col items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-green-100 flex items-center justify-center">
            <span className="text-5xl">✅</span>
          </div>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-700">出力完了</h2>
            <p className="text-lg text-gray-500 mt-2">
              {session?.target_month}の承認データをダウンロードしました
            </p>
            <p className="text-base text-gray-600 mt-1">
              {exportedCount}枚の承認済みバーコードIDを出力しました
            </p>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 w-full">
            <p className="text-yellow-700 font-bold text-base">📋 次の手順</p>
            <ol className="mt-2 text-sm text-yellow-700 space-y-1 list-decimal list-inside">
              <li>ダウンロードしたJSONファイルをUSBメモリにコピー</li>
              <li>USBメモリを社協へ持参または送付</li>
              <li>社協アプリで「USB取込」を実行してもらう</li>
            </ol>
          </div>
          <div className="flex flex-col gap-3 w-full">
            <button type="button" onClick={() => setStep("select")} className="btn-senior-outline w-full">
              別のセッションを出力する
            </button>
            <button type="button" onClick={() => onNavigate("h-home")} className="btn-senior-primary w-full bg-teal-600 hover:bg-teal-700">
              ホームへ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-lg mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* セッション選択 */}
        <div className="card-senior">
          <h2 className="section-title">出力するセッションを選択</h2>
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

        {/* 出力内容確認 */}
        {progress && session && (
          <div className="card-senior">
            <h2 className="section-title">出力内容の確認</h2>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                <span className="text-base font-bold text-gray-600">対象月</span>
                <span className="text-xl font-bold text-gray-800">{session.target_month}</span>
              </div>
              <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                <span className="text-base font-bold text-gray-600">出力ファイル名</span>
                <span className="text-sm font-mono text-gray-700">
                  approved_{session.target_month.replace("-", "")}.json
                </span>
              </div>
              <div className="flex items-center justify-between bg-green-50 rounded-xl px-4 py-3 border border-green-200">
                <span className="text-base font-bold text-green-700">照合済み件数</span>
                <span className="text-3xl font-bold text-green-700">
                  {progress.verified}
                  <span className="text-base ml-1">枚</span>
                </span>
              </div>
              {progress.pending > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
                  <p className="text-orange-700 font-bold text-base">
                    ⚠️ {progress.pending}枚が未照合です
                  </p>
                  <p className="text-sm text-orange-600 mt-1">
                    未照合の回数券は出力されません。照合を完了してから出力することをお勧めします。
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate("h-verify", selectedSessionId)}
                    className="mt-2 text-sm text-orange-700 underline font-bold"
                  >
                    バーコード照合画面へ →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleExport}
          disabled={loading || !selectedSessionId || (progress?.verified ?? 0) === 0}
          className="btn-senior-primary w-full bg-green-600 hover:bg-green-700"
        >
          {loading ? "処理中..." : "💾 承認JSONをダウンロードする"}
        </button>

        <p className="text-xs text-gray-400 text-center">
          ※ Webプレビュー版ではブラウザのダウンロード機能を使用します。
        </p>
      </div>
    </div>
  );
};

export default HealthUsbExportPage;
