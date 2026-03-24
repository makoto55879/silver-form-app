// ========================================
// S-09 月次報告書生成画面
// 対象月を選択し、報告書をXLSX/PDF形式で出力する
// ========================================

import React, { useState, useEffect } from "react";
import type { Screen, DailySummary } from "../types";
import { getMonthlySummary, getMonthlyOverview } from "../db";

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

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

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
  const [loading, setLoading] = useState(false);
  const [printMsg, setPrintMsg] = useState("");

  useEffect(() => {
    loadData();
  }, [selectedMonth]);

  const loadData = async () => {
    setLoading(true);
    const [year, month] = selectedMonth.split("-").map(Number);
    const [ov, sum] = await Promise.all([
      getMonthlyOverview(year, month),
      getMonthlySummary(year, month),
    ]);
    setOverview(ov);
    setSummaries(sum);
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
    setTimeout(() => setPrintMsg(""), 3000);
  };

  const selectedLabel = monthOptions.find((o) => o.value === selectedMonth)?.label ?? "";

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-3xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* 対象月選択 */}
        <div className="card-senior">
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

        {/* 集計プレビュー */}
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
                <p className="text-sm text-purple-600 font-bold">承認待ち回数券</p>
                <p className="text-4xl font-bold text-purple-700 mt-1">{overview.reviewingTickets}</p>
                <p className="text-sm text-purple-500">枚</p>
              </div>
            </div>
          </div>
        )}

        {/* 出力ボタン */}
        <div className="card-senior">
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
                      s.totalVisitors > 0
                        ? "bg-white"
                        : "bg-gray-50 text-gray-400"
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
      </div>
    </div>
  );
};

export default MonthlyReportPage;
