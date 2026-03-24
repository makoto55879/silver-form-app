// ========================================
// H-02 健康福祉課アプリ USBデータ取込画面
// 社協からのJSONファイルを読み込んで照合セッションを作成する
// ========================================

import React, { useState } from "react";
import type { HealthScreen } from "../../healthTypes";
import { createSessionFromUsb } from "../../healthDb";

interface HealthUsbImportPageProps {
  onNavigate: (screen: HealthScreen, sessionId?: string) => void;
}

interface ParsedUsbFile {
  format_version: string;
  target_month: string;
  source_app: string;
  tickets: Array<{
    barcode_id: string;
    serial_no: number;
    member_name: string;
    fee_unit: 100 | 200 | 300;
    used_at: string;
  }>;
}

const HealthUsbImportPage: React.FC<HealthUsbImportPageProps> = ({ onNavigate }) => {
  const [step, setStep] = useState<"select" | "confirm" | "done">("select");
  const [parsedData, setParsedData] = useState<ParsedUsbFile | null>(null);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [loading, setLoading] = useState(false);
  const [createdSessionId, setCreatedSessionId] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParseError("");
    setParsedData(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string) as ParsedUsbFile;

        // バリデーション
        if (json.source_app !== "shakyou") {
          setParseError("このファイルは社協アプリからの出力ではありません（source_app不一致）");
          return;
        }
        if (!Array.isArray(json.tickets)) {
          setParseError("ファイル形式が正しくありません（ticketsが見つかりません）");
          return;
        }
        if (!json.target_month) {
          setParseError("対象月（target_month）が見つかりません");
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

    const session = await createSessionFromUsb({
      target_month: parsedData.target_month,
      tickets: parsedData.tickets,
    });

    setCreatedSessionId(session.session_id);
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
              {parsedData?.target_month}のデータを取り込みました
            </p>
            <p className="text-base text-gray-600 mt-1">
              {parsedData?.tickets.length}枚の回数券データが登録されました
            </p>
          </div>
          <div className="flex flex-col gap-3 w-full">
            <button
              type="button"
              onClick={() => onNavigate("h-verify", createdSessionId)}
              className="btn-senior-primary w-full bg-teal-600 hover:bg-teal-700"
            >
              バーコード照合へ進む →
            </button>
            <button
              type="button"
              onClick={() => onNavigate("h-home")}
              className="btn-senior-outline w-full"
            >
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

        {/* ファイル選択 */}
        <div className="card-senior">
          <h2 className="section-title">社協からのJSONファイルを選択</h2>
          <p className="text-base text-gray-600 mb-4">
            社協アプリから出力された <code className="bg-gray-100 px-1 rounded text-sm">tickets_YYYYMM.json</code> を選択してください。
          </p>

          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-teal-300 rounded-xl cursor-pointer bg-teal-50 hover:bg-teal-100 transition-colors">
            <span className="text-4xl mb-2">📁</span>
            <span className="text-base font-bold text-teal-700">
              {fileName || "ファイルを選択"}
            </span>
            <span className="text-sm text-teal-500 mt-1">tickets_YYYYMM.json</span>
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
                <div className="flex items-center justify-between bg-teal-50 rounded-xl px-4 py-3 border border-teal-200">
                  <span className="text-base font-bold text-teal-700">回数券件数</span>
                  <span className="text-3xl font-bold text-teal-700">
                    {parsedData.tickets.length}
                    <span className="text-base ml-1">枚</span>
                  </span>
                </div>
              </div>

              {/* プレビューテーブル */}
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
                    {parsedData.tickets.map((t) => (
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
                className="btn-senior-primary flex-1 bg-teal-600 hover:bg-teal-700"
              >
                {loading ? "処理中..." : "取り込む"}
              </button>
            </div>
          </>
        )}

        {step === "select" && (
          <p className="text-xs text-gray-400 text-center">
            ※ Webプレビュー版ではブラウザのファイル選択機能を使用します。
          </p>
        )}
      </div>
    </div>
  );
};

export default HealthUsbImportPage;
