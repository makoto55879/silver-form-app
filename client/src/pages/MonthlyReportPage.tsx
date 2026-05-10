// ========================================
// S-09 月次報告書・USB出力画面（統合版）
// 月次報告書の生成・印刷と回収回数券のUSB出力をセットで実施する
// フロー: ① 対象月選択 → ② 報告書プレビュー → ③ 印刷 → ④ USB出力（JSON）
// ========================================

import React, { useState, useEffect } from "react";
import type { Screen, DailySummary, UsbExportFile } from "../types";
import { getMonthlySummary, getMonthlyOverview, generateUsbExport, markTicketsAsReviewing } from "../db";

interface MonthlyReportPageProps {
  onNavigate: (screen: Screen) => void;
}

function getMonthOptions(): { value: string; label: string }[] {
  const options = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${d.getFullYear()}年${d.getMonth() + 1}月`;
    options.push({ value, label });
  }
  return options;
}

type Step = "preview" | "usb-confirm" | "usb-done";

const MonthlyReportPage: React.FC<MonthlyReportPageProps> = ({ onNavigate }) => {
  const monthOptions = getMonthOptions();
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);
  const [overview, setOverview] = useState<{
    activeDays: number;
    totalVisitors: number;
    totalFee: number;
    reviewingTickets: number;
  } | null>(null);
  const [summaries, setSummaries] = useState<DailySummary[]>([]);
  const [exportData, setExportData] = useState<UsbExportFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<Step>("preview");
  const [updatedCount, setUpdatedCount] = useState(0);
  const [printMsg, setPrintMsg] = useState("");

  useEffect(() => {
    loadData();
  }, [selectedMonth]);

  const loadData = async () => {
    setLoading(true);
    const [year, month] = selectedMonth.split("-").map(Number);
    const [ov, sum, usb] = await Promise.all([
      getMonthlyOverview(year, month),
      getMonthlySummary(year, month),
      generateUsbExport(selectedMonth),
    ]);
    setOverview(ov);
    setSummaries(sum);
    setExportData(usb);
    setLoading(false);
  };

  const handlePrintPdf = () => {
    setPrintMsg("印刷ダイアログを開いています...");
    setTimeout(() => {
      window.print();
      setPrintMsg("");
    }, 300);
  };

  const handleExportXlsx = () => {
    setPrintMsg("※ Webプレビュー版ではXLSX出力はサポートされていません。Tauriアプリ版で利用可能です。");
    setTimeout(() => setPrintMsg(""), 4000);
  };

  const handleUsbExport = async () => {
    if (!exportData) return;
    setLoading(true);

    // JSONをダウンロード
    const json = JSON.stringify(exportData, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tickets_${selectedMonth.replace("-", "")}.json`;
    a.click();
    URL.revokeObjectURL(url);

    // ステータスをreviewing（承認待ち）に更新
    const count = await markTicketsAsReviewing(selectedMonth);
    setUpdatedCount(count);
    setStep("usb-done");
    setLoading(false);
  };

  const selectedLabel = monthOptions.find((o) => o.value === selectedMonth)?.label ?? "";

  // USB出力完了画面
  if (step === "usb-done") {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
        <div className="max-w-lg mx-auto w-full px-6 py-12 flex flex-col items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-green-100 flex items-center justify-center">
            <span className="text-5xl">✅</span>
          </div>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-700">月次報告・USB出力 完了</h2>
            <p className="text-lg text-gray-500 mt-2">
              {selectedLabel}の処理が完了しました
            </p>
            <p className="text-base text-gray-600 mt-1">
              {updatedCount}枚のステータスを「承認待ち」に更新しました
            </p>
          </div>

          {/* 完了チェックリスト */}
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 w-full">
            <p className="text-green-700 font-bold text-base mb-3">✅ 完了した作業</p>
            <ul className="space-y-2 text-sm text-green-700">
              <li className="flex items-center gap-2">
                <span className="text-green-500 font-bold">✓</span>
                報告書の印刷（または確認）
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-500 font-bold">✓</span>
                回収回数券データのJSONダウンロード
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-500 font-bold">✓</span>
                {updatedCount}枚のステータスを「承認待ち」に更新
              </li>
            </ul>
          </div>

          {/* 次の手順 */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 w-full">
            <p className="text-yellow-700 font-bold text-base">📋 次の手順</p>
            <ol className="mt-2 text-sm text-yellow-700 space-y-1 list-decimal list-inside">
              <li>ダウンロードしたJSONファイルをUSBメモリにコピー</li>
              <li>報告書の印刷物・回収した回数券・USBメモリを健康福祉課へ提出</li>
              <li>健康福祉課で照合・承認後、USBを返却してもらう</li>
              <li>「USB取込（承認済データ）」でステータスを更新する</li>
            </ol>
          </div>

          <div className="flex flex-col gap-3 w-full">
            <button type="button" onClick={() => { setStep("preview"); loadData(); }} className="btn-senior-outline w-full">
              別の月を処理する
            </button>
            <button type="button" onClick={() => onNavigate("admin-menu")} className="btn-senior-primary w-full">
              管理者メニューへ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  // USB出力確認画面
  if (step === "usb-confirm") {
    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
        <div className="max-w-lg mx-auto w-full px-4 py-6 flex flex-col gap-5">

          {/* ステップインジケーター */}
          <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
            <span className="text-blue-600 text-xl">💾</span>
            <div>
              <p className="text-blue-700 font-bold text-base">ステップ 2：回収回数券のUSB出力</p>
              <p className="text-sm text-blue-600">報告書と合わせて健康福祉課へ提出します</p>
            </div>
          </div>

          {/* 出力内容確認 */}
          {exportData && (
            <div className="card-senior">
              <h2 className="section-title">出力内容の確認（{selectedLabel}）</h2>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                  <span className="text-base font-bold text-gray-600">出力ファイル名</span>
                  <span className="text-sm font-mono text-gray-700">
                    tickets_{selectedMonth.replace("-", "")}.json
                  </span>
                </div>
                <div className="flex items-center justify-between bg-orange-50 rounded-xl px-4 py-3 border border-orange-200">
                  <span className="text-base font-bold text-orange-700">対象回数券件数</span>
                  <span className="text-3xl font-bold text-orange-700">
                    {exportData.tickets.length}
                    <span className="text-base ml-1">枚</span>
                  </span>
                </div>
              </div>

              {exportData.tickets.length === 0 ? (
                <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                  <p className="text-yellow-700 font-bold text-base">
                    ⚠️ 出力対象の回数券がありません
                  </p>
                  <p className="text-sm text-yellow-600 mt-1">
                    「回収済み」ステータスの回数券が存在しない場合、出力できません。
                  </p>
                </div>
              ) : (
                <>
                  {/* 回数券一覧（プレビュー） */}
                  <div className="mt-4 max-h-48 overflow-y-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead className="sticky top-0 bg-gray-100">
                        <tr>
                          <th className="border border-gray-200 px-2 py-1 text-left">バーコードID</th>
                          <th className="border border-gray-200 px-2 py-1 text-left">利用者名</th>
                          <th className="border border-gray-200 px-2 py-1 text-center">金額</th>
                          <th className="border border-gray-200 px-2 py-1 text-left">使用日時</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exportData.tickets.map((t) => (
                          <tr key={t.barcode_id} className="bg-white hover:bg-gray-50">
                            <td className="border border-gray-200 px-2 py-1 font-mono text-xs">{t.barcode_id}</td>
                            <td className="border border-gray-200 px-2 py-1">{t.member_name}</td>
                            <td className="border border-gray-200 px-2 py-1 text-center">{t.fee_unit}円</td>
                            <td className="border border-gray-200 px-2 py-1 text-xs text-gray-500">{t.used_at}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-3">
                    <p className="text-blue-700 text-sm font-bold">ℹ️ 出力後の処理</p>
                    <p className="text-blue-600 text-sm mt-1">
                      出力後、対象回数券のステータスが「承認待ち」に変更されます。
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleUsbExport}
              disabled={loading || !exportData || exportData.tickets.length === 0}
              className="btn-senior-primary w-full"
            >
              {loading ? "処理中..." : "💾 JSONをダウンロードする"}
            </button>
            <button
              type="button"
              onClick={() => setStep("preview")}
              className="btn-senior-outline w-full"
            >
              ← 報告書プレビューに戻る
            </button>
          </div>

          <p className="text-xs text-gray-400 text-center">
            ※ Webプレビュー版ではブラウザのダウンロード機能を使用します。
          </p>
        </div>
      </div>
    );
  }

  // メイン画面（報告書プレビュー）
  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-3xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* ステップインジケーター（印刷時非表示） */}
        <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 print:hidden">
          <span className="text-orange-600 text-xl">📊</span>
          <div>
            <p className="text-orange-700 font-bold text-base">ステップ 1：月次報告書の確認・印刷</p>
            <p className="text-sm text-orange-600">内容を確認して印刷後、USB出力へ進んでください</p>
          </div>
        </div>

        {/* 対象月選択（印刷時非表示） */}
        <div className="card-senior print:hidden">
          <h2 className="section-title">対象月を選択</h2>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-xl font-bold text-gray-700 bg-white focus:border-orange-400 focus:outline-none"
          >
            {monthOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* 集計プレビュー（印刷時はタイトルを大きく表示） */}
        {/* 印刷用ヘッダー */}
        <div className="hidden print:block text-center mb-4">
          <h1 className="text-2xl font-bold text-gray-800">月次報告書</h1>
          <p className="text-lg text-gray-600 mt-1">{selectedLabel}分</p>
          <p className="text-sm text-gray-400 mt-1">出力日時：{new Date().toLocaleDateString("ja-JP")}</p>
          <hr className="mt-3 border-gray-300" />
        </div>
        {loading ? (
          <div className="card-senior text-center py-8 text-gray-400 text-lg">
            集計中...
          </div>
        ) : overview && (
          <div className="card-senior">
            <h2 className="section-title">集計結果プレビュー（{selectedLabel}）</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 rounded-xl p-4 text-center">
                <p className="text-sm text-blue-600 font-bold">稼働日数</p>
                <p className="text-4xl font-bold text-blue-700 mt-1">{overview.activeDays}</p>
                <p className="text-sm text-blue-500">日</p>
              </div>
              <div className="bg-orange-50 rounded-xl p-4 text-center">
                <p className="text-sm text-orange-600 font-bold">延べ利用者数</p>
                <p className="text-4xl font-bold text-orange-700 mt-1">{overview.totalVisitors}</p>
                <p className="text-sm text-orange-500">人</p>
              </div>
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <p className="text-sm text-green-600 font-bold">売上合計</p>
                <p className="text-4xl font-bold text-green-700 mt-1">{overview.totalFee.toLocaleString()}</p>
                <p className="text-sm text-green-500">円</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-4 text-center">
                <p className="text-sm text-purple-600 font-bold">回収済み回数券</p>
                <p className="text-4xl font-bold text-purple-700 mt-1">
                  {exportData?.tickets.length ?? 0}
                </p>
                <p className="text-sm text-purple-500">枚（USB出力対象）</p>
              </div>
            </div>
          </div>
        )}

        {/* 報告書の出力（印刷時非表示） */}
        <div className="card-senior print:hidden">
          <h2 className="section-title">報告書の出力</h2>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleExportXlsx}
              className="btn-senior w-full bg-green-600 hover:bg-green-700 text-white flex items-center justify-center gap-3"
            >
              <span className="text-2xl">📊</span>
              XLSXファイルを出力（2シート）
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="btn-senior w-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-3"
            >
              <span className="text-2xl">🖨️</span>
              印刷用PDFを出力
            </button>
          </div>
          {printMsg && (
            <p className="mt-3 text-sm text-gray-600 bg-gray-50 rounded-lg p-3 border border-gray-200">
              {printMsg}
            </p>
          )}
        </div>

        {/* 日別集計テーブル（プレビュー） */}
        {summaries.length > 0 && (
          <div className="card-senior overflow-x-auto">
            <h2 className="section-title">日別集計（{selectedLabel}）</h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-200 px-2 py-2 text-center">日</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">曜</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">利用者数</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">無料</th>
                  <th className="border border-gray-200 px-2 py-2 text-center">売上(円)</th>
                </tr>
              </thead>
              <tbody>
                {summaries.map((s) => (
                  <tr
                    key={s.day}
                    className={`${
                      s.totalVisitors > 0 ? "bg-white" : "bg-gray-50 text-gray-400"
                    } ${
                      s.weekday === "日" ? "text-red-600" : s.weekday === "土" ? "text-blue-600" : ""
                    }`}
                  >
                    <td className="border border-gray-200 px-2 py-1.5 text-center font-bold">{s.day}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">{s.weekday}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">
                      {s.totalVisitors > 0 ? s.totalVisitors : "—"}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">
                      {s.freeVisitors > 0 ? s.freeVisitors : "—"}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5 text-right">
                      {s.totalFee > 0 ? s.totalFee.toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
                {/* 合計行 */}
                <tr className="bg-orange-50 font-bold">
                  <td colSpan={2} className="border border-gray-200 px-2 py-2 text-center">合計</td>
                  <td className="border border-gray-200 px-2 py-2 text-center">
                    {summaries.reduce((s, r) => s + r.totalVisitors, 0)}
                  </td>
                  <td className="border border-gray-200 px-2 py-2 text-center">
                    {summaries.reduce((s, r) => s + r.freeVisitors, 0)}
                  </td>
                  <td className="border border-gray-200 px-2 py-2 text-right">
                    {summaries.reduce((s, r) => s + r.totalFee, 0).toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* 次のステップへ（印刷時非表示） */}
        <div className="card-senior border-2 border-orange-300 bg-orange-50 print:hidden">
          <h2 className="section-title text-orange-700">次のステップ：回収回数券のUSB出力</h2>
          <p className="text-base text-orange-600 mb-4">
            報告書の確認・印刷が完了したら、回収した回数券データをUSBに出力します。
            報告書・回数券・USBをまとめて健康福祉課へ提出してください。
          </p>
          <div className="flex items-center justify-between bg-white rounded-xl px-4 py-3 border border-orange-200 mb-4">
            <span className="text-base font-bold text-gray-600">USB出力対象（回収済み回数券）</span>
            <span className="text-3xl font-bold text-orange-700">
              {exportData?.tickets.length ?? 0}
              <span className="text-base ml-1">枚</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStep("usb-confirm")}
            className="btn-senior-primary w-full"
          >
            💾 USB出力へ進む →
          </button>
        </div>

      </div>
    </div>
  );
};

export default MonthlyReportPage;
