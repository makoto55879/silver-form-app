// ========================================
// S-09 月次報告書生成画面
// コンテナ構成：
//   ① 対象月を選択
//   ② 集計結果プレビュー ＋ 日別集計プレビュー
//   ③ 月次報告ファイル生成ボタン（XLSX・PDF・JSON 一括出力）
// ========================================

import React, { useState, useEffect } from "react";
import type { Screen, DailySummary, UsbExportFile } from "../types";
import { getMonthlySummary, getMonthlyOverview, generateUsbExport, getAllMembers } from "../db";
import * as XLSX from "xlsx";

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
  const [generating, setGenerating] = useState(false);
  const [genMsg, setGenMsg] = useState("");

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

  const selectedLabel = monthOptions.find((o) => o.value === selectedMonth)?.label ?? "";

  // ─────────────────────────────────────────
  // 月次報告ファイル生成（XLSX・PDF・JSON 一括）
  // ─────────────────────────────────────────
  const handleGenerateAll = async () => {
    if (!overview || summaries.length === 0) {
      setGenMsg("⚠️ 集計データがありません。対象月を確認してください。");
      setTimeout(() => setGenMsg(""), 4000);
      return;
    }
    setGenerating(true);
    setGenMsg("生成中...");

    try {
      // ① XLSX出力
      const wb = XLSX.utils.book_new();

      const sheet1Data = [
        [`日別集計表（${selectedLabel}）`],
        ["日", "曜", "利用者数", "無料", "売上（円）"],
        ...summaries.map((s) => [
          s.day,
          s.weekday,
          s.totalVisitors > 0 ? s.totalVisitors : "",
          s.freeVisitors > 0 ? s.freeVisitors : "",
          s.totalFee > 0 ? s.totalFee : "",
        ]),
        [
          "合計", "",
          summaries.reduce((a, s) => a + s.totalVisitors, 0),
          summaries.reduce((a, s) => a + s.freeVisitors, 0),
          summaries.reduce((a, s) => a + s.totalFee, 0),
        ],
      ];
      const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
      ws1["!cols"] = [{ wch: 5 }, { wch: 5 }, { wch: 10 }, { wch: 8 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, ws1, "日別集計");

      const allMembers = await getAllMembers();
      const [year, month] = selectedMonth.split("-").map(Number);
      const startStr = `${year}/${String(month).padStart(2, "0")}/01`;
      const endDate = new Date(year, month, 1);
      const endStr = `${endDate.getFullYear()}/${String(endDate.getMonth() + 1).padStart(2, "0")}/01`;
      const rawHistory = localStorage.getItem("senior_gym_history");
      const allHistory = rawHistory ? JSON.parse(rawHistory) : [];
      const monthHistory = allHistory.filter(
        (h: { used_at: string; ticket_used: number }) =>
          h.used_at >= startStr && h.used_at < endStr && h.ticket_used >= 0
      );
      const memberVisitMap = new Map<number, { name: string; count: number; freeCount: number; fee: number }>();
      for (const h of monthHistory) {
        const member = allMembers.find((m) => m.id === h.member_id);
        if (!member) continue;
        if (!memberVisitMap.has(h.member_id)) {
          memberVisitMap.set(h.member_id, { name: member.name, count: 0, freeCount: 0, fee: 0 });
        }
        const entry = memberVisitMap.get(h.member_id)!;
        entry.count++;
        entry.fee += h.fee;
        if (h.fee === 0 && h.ticket_used === 0) entry.freeCount++;
      }
      const sheet2Data = [
        [`利用者別集計表（${selectedLabel}）`],
        ["利用者名", "利用回数", "無料回数", "合計金額（円）"],
        ...Array.from(memberVisitMap.values()).map((v) => [
          v.name, v.count, v.freeCount > 0 ? v.freeCount : "", v.fee > 0 ? v.fee : "",
        ]),
        [
          "合計",
          Array.from(memberVisitMap.values()).reduce((a, v) => a + v.count, 0),
          Array.from(memberVisitMap.values()).reduce((a, v) => a + v.freeCount, 0),
          Array.from(memberVisitMap.values()).reduce((a, v) => a + v.fee, 0),
        ],
      ];
      const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
      ws2["!cols"] = [{ wch: 15 }, { wch: 10 }, { wch: 10 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws2, "利用者別集計");
      XLSX.writeFile(wb, `月次報告書_${selectedMonth.replace("-", "")}.xlsx`);

      // ② PDF出力（iframe方式）
      await new Promise<void>((resolve) => {
        const today = new Date().toLocaleDateString("ja-JP");
        const rowsHtml = summaries.map((s) => {
          const isRed = s.weekday === "日";
          const isBlue = s.weekday === "土";
          const color = isRed ? "color:#dc2626" : isBlue ? "color:#2563eb" : "";
          const bg = s.totalVisitors > 0 ? "" : "background:#f9fafb;color:#9ca3af";
          return `<tr style="${bg}">
            <td style="border:1px solid #e5e7eb;padding:2px 4px;text-align:center;font-weight:bold;${color}">${s.day}</td>
            <td style="border:1px solid #e5e7eb;padding:2px 4px;text-align:center;${color}">${s.weekday}</td>
            <td style="border:1px solid #e5e7eb;padding:2px 4px;text-align:center">${s.totalVisitors > 0 ? s.totalVisitors : "—"}</td>
            <td style="border:1px solid #e5e7eb;padding:2px 4px;text-align:center">${s.freeVisitors > 0 ? s.freeVisitors : "—"}</td>
            <td style="border:1px solid #e5e7eb;padding:2px 4px;text-align:right">${s.totalFee > 0 ? s.totalFee.toLocaleString() : "—"}</td>
          </tr>`;
        }).join("");
        const totalVisitors = summaries.reduce((a, s) => a + s.totalVisitors, 0);
        const totalFree = summaries.reduce((a, s) => a + s.freeVisitors, 0);
        const totalFee = summaries.reduce((a, s) => a + s.totalFee, 0);
        const ticketCount = exportData?.tickets.length ?? 0;
        const printHtml = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>月次報告書 ${selectedLabel}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    body { font-family: "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Meiryo", sans-serif; font-size: 9pt; color: #111; background: white; margin: 0; }
    h1 { font-size: 14pt; font-weight: bold; text-align: center; margin: 0 0 2px; }
    .subtitle { text-align: center; font-size: 9pt; color: #555; margin: 0 0 2px; }
    .date { text-align: center; font-size: 7pt; color: #999; margin: 0 0 6px; }
    hr { border: none; border-top: 1px solid #ccc; margin: 0 0 8px; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-bottom: 8px; }
    .summary-card { border: 1px solid #ccc; border-radius: 4px; padding: 4px 6px; text-align: center; }
    .summary-label { font-size: 7pt; font-weight: bold; margin-bottom: 2px; }
    .summary-value { font-size: 16pt; font-weight: bold; line-height: 1.1; }
    .summary-unit { font-size: 7pt; }
    .section-title { font-size: 10pt; font-weight: bold; border-bottom: 2px solid #fed7aa; padding-bottom: 2px; margin: 0 0 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 8pt; }
    th { background: #f3f4f6; border: 1px solid #e5e7eb; padding: 2px 4px; text-align: center; }
    .total-row { background: #fff7ed; font-weight: bold; }
    .total-row td { border: 1px solid #e5e7eb; padding: 2px 4px; }
  </style>
</head>
<body>
  <h1>月次報告書</h1>
  <p class="subtitle">${selectedLabel}分</p>
  <p class="date">出力日時：${today}</p>
  <hr>
  <div class="summary">
    <div class="summary-card"><div class="summary-label" style="color:#1d4ed8">稼働日数</div><div class="summary-value" style="color:#1d4ed8">${overview!.activeDays}</div><div class="summary-unit" style="color:#3b82f6">日</div></div>
    <div class="summary-card"><div class="summary-label" style="color:#c2410c">延べ利用者数</div><div class="summary-value" style="color:#c2410c">${overview!.totalVisitors}</div><div class="summary-unit" style="color:#f97316">人</div></div>
    <div class="summary-card"><div class="summary-label" style="color:#15803d">売上合計</div><div class="summary-value" style="color:#15803d">${overview!.totalFee.toLocaleString()}</div><div class="summary-unit" style="color:#22c55e">円</div></div>
    <div class="summary-card"><div class="summary-label" style="color:#7e22ce">回収済み回数券</div><div class="summary-value" style="color:#7e22ce">${ticketCount}</div><div class="summary-unit" style="color:#a855f7">枚（USB出力対象）</div></div>
  </div>
  <p class="section-title">日別集計（${selectedLabel}）</p>
  <table>
    <thead><tr><th>日</th><th>曜</th><th>利用者数</th><th>無料</th><th>売上(円)</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot><tr class="total-row"><td colspan="2" style="text-align:center">合計</td><td style="text-align:center">${totalVisitors}</td><td style="text-align:center">${totalFree}</td><td style="text-align:right">${totalFee.toLocaleString()}</td></tr></tfoot>
  </table>
</body>
</html>`;
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.top = "-9999px";
        iframe.style.left = "-9999px";
        iframe.style.width = "210mm";
        iframe.style.height = "297mm";
        document.body.appendChild(iframe);
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDoc) { resolve(); return; }
        iframeDoc.open();
        iframeDoc.write(printHtml);
        iframeDoc.close();
        setTimeout(() => {
          iframe.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(iframe);
            resolve();
          }, 500);
        }, 300);
      });

      // ③ JSON出力
      if (exportData) {
        const json = JSON.stringify(exportData, null, 2);
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `tickets_${selectedMonth.replace("-", "")}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }

      setGenMsg("✅ XLSX・PDF・JSONの出力が完了しました！");
      setTimeout(() => setGenMsg(""), 5000);
    } catch (e) {
      console.error(e);
      setGenMsg("❌ 出力中にエラーが発生しました。ブラウザのコンソールを確認してください。");
      setTimeout(() => setGenMsg(""), 5000);
    } finally {
      setGenerating(false);
    }
  };

  // ─────────────────────────────────────────
  // JSX
  // ─────────────────────────────────────────
  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-3xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* コンテナ1：対象月を選択                  */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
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

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* コンテナ2：集計結果プレビュー＋日別集計   */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <div className="card-senior">
          <h2 className="section-title">集計結果プレビュー（{selectedLabel}）</h2>
          {loading ? (
            <div className="text-center py-8 text-gray-400 text-lg">集計中...</div>
          ) : overview ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 rounded-xl p-4 text-center">
                <p className="text-sm font-bold text-blue-700 mb-1">稼働日数</p>
                <p className="text-4xl font-bold text-blue-600">{overview.activeDays}</p>
                <p className="text-sm text-blue-500">日</p>
              </div>
              <div className="bg-orange-50 rounded-xl p-4 text-center">
                <p className="text-sm font-bold text-orange-700 mb-1">延べ利用者数</p>
                <p className="text-4xl font-bold text-orange-600">{overview.totalVisitors}</p>
                <p className="text-sm text-orange-500">人</p>
              </div>
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <p className="text-sm font-bold text-green-700 mb-1">売上合計</p>
                <p className="text-4xl font-bold text-green-600">{overview.totalFee.toLocaleString()}</p>
                <p className="text-sm text-green-500">円</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-4 text-center">
                <p className="text-sm font-bold text-purple-700 mb-1">回収済み回数券</p>
                <p className="text-4xl font-bold text-purple-600">{exportData?.tickets.length ?? 0}</p>
                <p className="text-sm text-purple-500">枚（USB出力対象）</p>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400 text-base">データがありません</div>
          )}

          {/* 日別集計テーブル */}
          {!loading && summaries.length > 0 && (
            <div className="mt-6">
              <h3 className="section-title">日別集計（{selectedLabel}）</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border border-gray-200 px-3 py-2 text-center">日</th>
                      <th className="border border-gray-200 px-3 py-2 text-center">曜</th>
                      <th className="border border-gray-200 px-3 py-2 text-center">利用者数</th>
                      <th className="border border-gray-200 px-3 py-2 text-center">無料</th>
                      <th className="border border-gray-200 px-3 py-2 text-center">売上(円)</th>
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
                        <td className="border border-gray-200 px-3 py-2 text-center font-bold">{s.day}</td>
                        <td className="border border-gray-200 px-3 py-2 text-center">{s.weekday}</td>
                        <td className="border border-gray-200 px-3 py-2 text-center">
                          {s.totalVisitors > 0 ? s.totalVisitors : "—"}
                        </td>
                        <td className="border border-gray-200 px-3 py-2 text-center">
                          {s.freeVisitors > 0 ? s.freeVisitors : "—"}
                        </td>
                        <td className="border border-gray-200 px-3 py-2 text-right">
                          {s.totalFee > 0 ? s.totalFee.toLocaleString() : "—"}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-orange-50 font-bold">
                      <td colSpan={2} className="border border-gray-200 px-3 py-2 text-center">合計</td>
                      <td className="border border-gray-200 px-3 py-2 text-center">
                        {summaries.reduce((s, r) => s + r.totalVisitors, 0)}
                      </td>
                      <td className="border border-gray-200 px-3 py-2 text-center">
                        {summaries.reduce((s, r) => s + r.freeVisitors, 0)}
                      </td>
                      <td className="border border-gray-200 px-3 py-2 text-right">
                        {summaries.reduce((s, r) => s + r.totalFee, 0).toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* コンテナ3：月次報告ファイル生成           */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <div className="card-senior">
          <h2 className="section-title">月次報告ファイルの生成</h2>
          <p className="text-sm text-gray-500 mb-4">
            ボタンを押すと、<strong>XLSXファイル・印刷用PDF・JSONファイル</strong>の3種類が一括で出力されます。
          </p>
          <button
            type="button"
            onClick={handleGenerateAll}
            disabled={generating || loading || !overview}
            className="btn-senior-primary w-full text-xl py-5 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            <span className="text-2xl">📋</span>
            {generating ? "生成中..." : "月次報告ファイルを生成する"}
          </button>
          {genMsg && (
            <p className={`mt-3 text-sm rounded-lg p-3 border ${
              genMsg.startsWith("✅")
                ? "text-green-700 bg-green-50 border-green-200"
                : genMsg.startsWith("❌") || genMsg.startsWith("⚠️")
                ? "text-red-700 bg-red-50 border-red-200"
                : "text-gray-600 bg-gray-50 border-gray-200"
            }`}>
              {genMsg}
            </p>
          )}
          <div className="mt-4 bg-gray-50 rounded-xl p-4 border border-gray-200">
            <p className="text-xs font-bold text-gray-500 mb-2">出力ファイル一覧</p>
            <ul className="text-xs text-gray-600 space-y-1">
              <li className="flex items-center gap-2">
                <span className="text-green-600 font-bold">📊</span>
                <span><code>月次報告書_{selectedMonth.replace("-", "")}.xlsx</code> — 日別集計・利用者別集計（2シート）</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-blue-600 font-bold">🖨️</span>
                <span>印刷ダイアログ — A4縦1ページの月次報告書PDF</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="text-orange-600 font-bold">💾</span>
                <span><code>tickets_{selectedMonth.replace("-", "")}.json</code> — 回収済み回数券データ（USB提出用）</span>
              </li>
            </ul>
          </div>
        </div>

        {/* 管理者メニューへ戻るボタン */}
        <button
          type="button"
          onClick={() => onNavigate("admin-menu")}
          className="btn-senior-outline w-full"
        >
          管理者メニューへ戻る
        </button>

      </div>
    </div>
  );
};

export default MonthlyReportPage;
