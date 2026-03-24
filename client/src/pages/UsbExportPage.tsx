// ========================================
// S-12 USB出力画面
// 月次報告書XLSXと回数券JSONをUSBへ書き出す
// ========================================

import React, { useState, useEffect } from "react";
import type { Screen, UsbExportFile } from "../types";
import { generateUsbExport, markTicketsAsReviewing } from "../db";

interface UsbExportPageProps {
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

const UsbExportPage: React.FC<UsbExportPageProps> = ({ onNavigate }) => {
  const monthOptions = getMonthOptions();
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);
  const [exportData, setExportData] = useState<UsbExportFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"select" | "confirm" | "done">("select");
  const [updatedCount, setUpdatedCount] = useState(0);

  useEffect(() => {
    if (step === "select") loadPreview();
  }, [selectedMonth, step]);

  const loadPreview = async () => {
    setLoading(true);
    const data = await generateUsbExport(selectedMonth);
    setExportData(data);
    setLoading(false);
  };

  const handleExport = async () => {
    if (!exportData) return;
    setLoading(true);

    // JSONをダウンロード（ブラウザのダウンロード機能を使用）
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
    setStep("done");
    setLoading(false);
  };

  const selectedLabel = monthOptions.find((o) => o.value === selectedMonth)?.label ?? "";

  // 完了画面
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
              {selectedLabel}の回数券データをダウンロードしました
            </p>
            <p className="text-base text-gray-600 mt-1">
              {updatedCount}枚のステータスを「承認待ち」に更新しました
            </p>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 w-full">
            <p className="text-yellow-700 font-bold text-base">📋 次の手順</p>
            <ol className="mt-2 text-sm text-yellow-700 space-y-1 list-decimal list-inside">
              <li>ダウンロードしたJSONファイルをUSBメモリにコピー</li>
              <li>USBメモリを健康福祉課へ持参</li>
              <li>健康福祉課で照合・承認後、USBを返却してもらう</li>
              <li>「USB取込」でステータスを更新する</li>
            </ol>
          </div>
          <div className="flex flex-col gap-3 w-full">
            <button type="button" onClick={() => { setStep("select"); }} className="btn-senior-outline w-full">
              別の月を出力する
            </button>
            <button type="button" onClick={() => onNavigate("admin-menu")} className="btn-senior-primary w-full">
              管理者メニューへ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      <div className="max-w-lg mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* 対象月選択 */}
        <div className="card-senior">
          <h2 className="section-title">出力する月を選択</h2>
          <select
            value={selectedMonth}
            onChange={(e) => { setSelectedMonth(e.target.value); setStep("select"); }}
            className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-xl font-bold text-gray-700 bg-white focus:border-orange-400 focus:outline-none"
          >
            {monthOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* 出力内容確認 */}
        {loading ? (
          <div className="card-senior text-center py-8 text-gray-400 text-lg">確認中...</div>
        ) : exportData && (
          <div className="card-senior">
            <h2 className="section-title">出力内容の確認</h2>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                <span className="text-base font-bold text-gray-600">対象月</span>
                <span className="text-xl font-bold text-gray-800">{selectedLabel}</span>
              </div>
              <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                <span className="text-base font-bold text-gray-600">出力ファイル名</span>
                <span className="text-base font-mono text-gray-700">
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
                  <p className="text-blue-700 text-sm font-bold">
                    ℹ️ 出力後の処理
                  </p>
                  <p className="text-blue-600 text-sm mt-1">
                    出力後、対象回数券のステータスが「承認待ち」に変更されます。
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {/* 出力ボタン */}
        <button
          type="button"
          onClick={handleExport}
          disabled={loading || !exportData || exportData.tickets.length === 0}
          className="btn-senior-primary w-full"
        >
          {loading ? "処理中..." : "💾 JSONをダウンロードする"}
        </button>

        <p className="text-xs text-gray-400 text-center">
          ※ Webプレビュー版ではブラウザのダウンロード機能を使用します。
          Tauriアプリ版では直接USBへ書き出します。
        </p>
      </div>
    </div>
  );
};

export default UsbExportPage;
