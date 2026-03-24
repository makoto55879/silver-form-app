// ========================================
// S-13 USB取込画面
// 健康福祉課からの承認済みJSONをUSBから取り込み、ステータスを更新する
// ========================================

import React, { useState } from "react";
import type { Screen, UsbApprovedFile } from "../types";
import { importUsbApproved } from "../db";

interface UsbImportPageProps {
  onNavigate: (screen: Screen) => void;
}

const UsbImportPage: React.FC<UsbImportPageProps> = ({ onNavigate }) => {
  const [step, setStep] = useState<"select" | "confirm" | "done">("select");
  const [parsedData, setParsedData] = useState<UsbApprovedFile | null>(null);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [loading, setLoading] = useState(false);
  const [updatedCount, setUpdatedCount] = useState(0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParseError("");
    setParsedData(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string) as UsbApprovedFile;

        // バリデーション
        if (json.source_app !== "kenkou_fukushi") {
          setParseError("このファイルは健康福祉課アプリからの出力ではありません（source_app不一致）");
          return;
        }
        if (!Array.isArray(json.approved_barcode_ids)) {
          setParseError("ファイル形式が正しくありません（approved_barcode_idsが見つかりません）");
          return;
        }

        setParsedData(json);
        setStep("confirm");
      } catch {
        setParseError("JSONファイルの読み込みに失敗しました。ファイルが正しいか確認してください。");
      }
    };
    reader.readAsText(file, "utf-8");
  };

  const handleImport = async () => {
    if (!parsedData) return;
    setLoading(true);
    const count = await importUsbApproved(parsedData);
    setUpdatedCount(count);
    setStep("done");
    setLoading(false);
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
            <h2 className="text-2xl font-bold text-gray-700">取込完了</h2>
            <p className="text-lg text-gray-500 mt-2">
              承認済みデータを取り込みました
            </p>
            <p className="text-base text-gray-600 mt-1">
              {updatedCount}枚のステータスを「払い出し可能」に更新しました
            </p>
            {parsedData && (
              <p className="text-sm text-gray-500 mt-1">
                対象月：{parsedData.target_month}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-3 w-full">
            <button type="button" onClick={() => { setStep("select"); setParsedData(null); setFileName(""); }} className="btn-senior-outline w-full">
              別のファイルを取り込む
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

        {/* ファイル選択 */}
        <div className="card-senior">
          <h2 className="section-title">承認済みJSONファイルを選択</h2>
          <p className="text-base text-gray-600 mb-4">
            健康福祉課アプリから出力された <code className="bg-gray-100 px-1 rounded text-sm">approved_YYYYMM.json</code> を選択してください。
          </p>

          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
            <span className="text-4xl mb-2">📁</span>
            <span className="text-base font-bold text-gray-600">
              {fileName || "ファイルを選択"}
            </span>
            <span className="text-sm text-gray-400 mt-1">approved_YYYYMM.json</span>
            <input
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {parseError && (
            <div className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3">
              <p className="text-red-700 font-bold text-base">⚠️ エラー</p>
              <p className="text-red-600 text-sm mt-1">{parseError}</p>
            </div>
          )}
        </div>

        {/* 取込内容確認 */}
        {step === "confirm" && parsedData && (
          <>
            <div className="card-senior">
              <h2 className="section-title">取込内容の確認</h2>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                  <span className="text-base font-bold text-gray-600">ファイル名</span>
                  <span className="text-sm font-mono text-gray-700">{fileName}</span>
                </div>
                <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                  <span className="text-base font-bold text-gray-600">対象月</span>
                  <span className="text-xl font-bold text-gray-800">{parsedData.target_month}</span>
                </div>
                <div className="flex items-center justify-between bg-green-50 rounded-xl px-4 py-3 border border-green-200">
                  <span className="text-base font-bold text-green-700">承認済み回数券件数</span>
                  <span className="text-3xl font-bold text-green-700">
                    {parsedData.approved_barcode_ids.length}
                    <span className="text-base ml-1">枚</span>
                  </span>
                </div>
                <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                  <span className="text-base font-bold text-gray-600">出力日時</span>
                  <span className="text-sm text-gray-700">
                    {new Date(parsedData.exported_at).toLocaleString("ja-JP")}
                  </span>
                </div>
              </div>

              <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-blue-700 text-sm font-bold">ℹ️ 取込後の処理</p>
                <p className="text-blue-600 text-sm mt-1">
                  対象回数券のステータスが「払い出し可能」に更新されます。
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setStep("select"); setParsedData(null); setFileName(""); }}
                className="btn-senior-outline flex-1"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={loading}
                className="btn-senior-primary flex-1"
              >
                {loading ? "処理中..." : "ステータスを更新する"}
              </button>
            </div>
          </>
        )}

        {step === "select" && (
          <p className="text-xs text-gray-400 text-center">
            ※ Webプレビュー版ではブラウザのファイル選択機能を使用します。
            Tauriアプリ版では直接USBから読み込みます。
          </p>
        )}
      </div>
    </div>
  );
};

export default UsbImportPage;
