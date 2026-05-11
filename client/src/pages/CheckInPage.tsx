// ========================================
// チェックイン画面
// ========================================
// タブ①：名前で検索 → 選択 → 料金確認 → チェックイン完了（都度利用 or 回数券利用）
// タブ②：回数券スキャン → バーコード照合 → チェックイン完了
// ========================================

import React, { useState, useCallback, useEffect, useRef } from "react";
import type { Member, Screen, Ticket } from "../types";
import { RESIDENCE_LABELS, calcFee, calcAge } from "../types";
import {
  searchMembers,
  getAllMembers,
  checkInDrop,
  checkIn,
  checkInByBarcode,
  getTicketByBarcode,
} from "../db";
import { useKeyboardFocus } from "../hooks/useKeyboard";
import MemberFormPage from "./MemberFormPage";

type TabMode = "name" | "scan";

type Step =
  | "search"              // 利用者を検索（名前タブ）
  | "fee-confirm"         // 料金確認・チェックイン実行
  | "done"                // 完了
  | "new-register"        // 新規登録フォーム（名簿なし）
  | "ticket-scan"         // 名前検索タブ：回数券バーコード照合入力
  | "ticket-scan-confirm" // 名前検索タブ：回数券照合確認
  | "scan-input"          // バーコード入力（スキャンタブ）
  | "scan-confirm"        // スキャン照合結果確認
  | "scan-done";          // スキャンチェックイン完了

interface CheckInPageProps {
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const CheckInPage: React.FC<CheckInPageProps> = ({ onNavigate }) => {
  const [tab, setTab] = useState<TabMode>("name");
  const [step, setStep] = useState<Step>("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedFee, setCompletedFee] = useState(0);
  const [completedType, setCompletedType] = useState<"drop" | "ticket" | "free">("drop");

  // スキャンタブ用
  const [barcodeInput, setBarcodeInput] = useState("");
  const [scannedTicket, setScannedTicket] = useState<Ticket | null>(null);
  const [scanError, setScanError] = useState("");
  const [scanDoneTicket, setScanDoneTicket] = useState<Ticket | null>(null);
  const barcodeRef = useRef<HTMLInputElement>(null);
  // 名前検索タブ：回数券照合用
  const [ticketBarcodeInput, setTicketBarcodeInput] = useState("");
  const [ticketScanError, setTicketScanError] = useState("");
  const [ticketScanned, setTicketScanned] = useState<Ticket | null>(null);
  const ticketBarcodeRef = useRef<HTMLInputElement>(null);

  const { handleFocus } = useKeyboardFocus();

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setIsLoading(true);
    try { setResults(await getAllMembers()); }
    finally { setIsLoading(false); }
  };

  const handleSearch = useCallback(async (q: string) => {
    setQuery(q);
    setIsLoading(true);
    try {
      setResults(q.trim() === "" ? await getAllMembers() : await searchMembers(q.trim()));
    } finally { setIsLoading(false); }
  }, []);

  const handleSelectMember = (member: Member) => {
    setSelectedMember(member);
    setStep("fee-confirm");
  };

  // 都度利用チェックイン
  const handleCheckInDrop = async () => {
    if (!selectedMember) return;
    setIsProcessing(true);
    try {
      const age = calcAge(selectedMember.birth_date);
      const { fee, isFree } = calcFee({
        age,
        residence: selectedMember.residence,
        uses_power_rehab: selectedMember.uses_power_rehab,
      });
      const note = isFree
        ? selectedMember.uses_power_rehab
          ? "パワーリハビリ"
          : "無料利用（中学生以下）"
        : selectedMember.uses_power_rehab
          ? "パワーリハビリ"
          : "都度利用";
      await checkInDrop(selectedMember.id, fee, note);
      setCompletedFee(fee);
      setCompletedType(isFree ? "free" : "drop");
      setStep("done");
    } catch (e) {
      alert("チェックインに失敗しました: " + String(e));
    } finally {
      setIsProcessing(false);
    }
  };

  // 回数券利用ボタン押下→バーコード照合画面へ遷移
  const handleCheckInTicket = () => {
    setTicketBarcodeInput("");
    setTicketScanError("");
    setTicketScanned(null);
    setStep("ticket-scan");
    setTimeout(() => ticketBarcodeRef.current?.focus(), 100);
  };

  // 名前検索タブ：回数券バーコード照合
  const handleTicketScan = async (barcode?: string) => {
    if (!selectedMember) return;
    const id = (barcode ?? ticketBarcodeInput).trim().toUpperCase();
    if (!id) return;
    setTicketScanError("");
    setIsProcessing(true);
    try {
      const ticket = await getTicketByBarcode(id);
      if (!ticket) {
        setTicketScanError(`バーコード「${id}」は登録されていません`);
        return;
      }
      if (ticket.status !== "issued") {
        const statusLabel: Record<string, string> = {
          available: "払い出し可能（未払い出し）",
          pending:   "回収済み（使用済み）",
          reviewing: "承認待ち（処理中）",
        };
        setTicketScanError(`この回数券は使用できません（現在のステータス：${statusLabel[ticket.status] ?? ticket.status}）`);
        return;
      }
      // 回数券の所持者と選択利用者の照合
      if (ticket.member_id !== null && ticket.member_id !== undefined && ticket.member_id !== selectedMember.id) {
        setTicketScanError(`この回数券は別の方のものです（登録名：${ticket.member_name ?? "不明"}）。別の回数券をご確認ください。`);
        return;
      }
      setTicketScanned(ticket);
      setStep("ticket-scan-confirm");
    } finally {
      setIsProcessing(false);
    }
  };

  // 名前検索タブ：回数券照合後のチェックイン実行
  const handleTicketScanCheckIn = async () => {
    if (!selectedMember || !ticketScanned) return;
    setIsProcessing(true);
    try {
      await checkInByBarcode(ticketScanned.barcode_id, selectedMember.id, selectedMember.name);
      setCompletedFee(0);
      setCompletedType("ticket");
      setStep("done");
    } catch (e) {
      alert("チェックインに失敗しました: " + String(e));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setTab("name");
    setStep("search");
    setQuery("");
    setSelectedMember(null);
    setBarcodeInput("");
    setScannedTicket(null);
    setScanError("");
    setScanDoneTicket(null);
    setTicketBarcodeInput("");
    setTicketScanError("");
    setTicketScanned(null);
    loadAll();
  };

  // ===== バーコードスキャン照合 =====
  const handleScan = async (barcode?: string) => {
    const id = (barcode ?? barcodeInput).trim().toUpperCase();
    if (!id) return;
    setScanError("");
    setIsProcessing(true);
    try {
      const ticket = await getTicketByBarcode(id);
      if (!ticket) {
        setScanError(`バーコード「${id}」は登録されていません`);
        setScannedTicket(null);
        return;
      }
      if (ticket.status !== "issued") {
        const statusLabel: Record<string, string> = {
          available: "払い出し可能（未払い出し）",
          pending:   "回収済み（使用済み）",
          reviewing: "承認待ち（処理中）",
        };
        setScanError(`この回数券は使用できません（現在のステータス：${statusLabel[ticket.status] ?? ticket.status}）`);
        setScannedTicket(null);
        return;
      }
      setScannedTicket(ticket);
      setStep("scan-confirm");
    } finally {
      setIsProcessing(false);
    }
  };

  // バーコードスキャンチェックイン実行
  const handleScanCheckIn = async () => {
    if (!scannedTicket) return;
    setIsProcessing(true);
    try {
      const memberId   = scannedTicket.member_id   ?? 0;
      const memberName = scannedTicket.member_name ?? "不明";
      await checkInByBarcode(scannedTicket.barcode_id, memberId, memberName);
      setScanDoneTicket(scannedTicket);
      setStep("scan-done");
    } catch (e) {
      alert("チェックインに失敗しました: " + String(e));
    } finally {
      setIsProcessing(false);
    }
  };

  // ===== 新規登録フォーム =====
  if (step === "new-register") {
    return (
      <MemberFormPage
        mode="register"
        onNavigate={onNavigate}
        onRegisteredAndCheckIn={(newId) => {
          getAllMembers().then((all) => {
            const m = all.find((x) => x.id === newId) ?? null;
            setSelectedMember(m);
            setStep("fee-confirm");
          });
        }}
      />
    );
  }

  // ===== 完了画面（都度利用・回数券利用） =====
  if (step === "done" && selectedMember) {
    const isTicket = completedType === "ticket";
    const isFree   = completedType === "free";
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-green-50 to-white px-6">
        <div className="max-w-md w-full text-center">
          <div className="text-8xl mb-6">✅</div>
          <h2 className="text-3xl font-black text-green-700 mb-3">チェックイン完了！</h2>
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-green-200">
            <p className="text-2xl font-bold text-gray-800 mb-2">{selectedMember.name} さん</p>
            <p className="text-gray-500 mb-4">{selectedMember.name_kana}</p>
            <div className={`rounded-xl p-4 ${isFree || isTicket ? "bg-green-50" : "bg-orange-50"}`}>
              <p className="text-base text-gray-600">
                {isTicket ? "回数券利用" : isFree ? "無料利用" : "都度利用"}
              </p>
              {isTicket ? (
                <p className="text-4xl font-black text-green-700 mt-1">回数券 1枚使用</p>
              ) : isFree ? (
                <p className="text-5xl font-black text-green-700 mt-1">無料</p>
              ) : (
                <p className="text-5xl font-black text-orange-700 mt-1">
                  ¥{completedFee.toLocaleString()}
                </p>
              )}
            </div>
          </div>
          <p className="text-lg text-gray-600 mb-8">
            {isTicket ? "回数券を回収してください。" : isFree ? "" : "料金をお受け取りください。"}
            <br />ご利用ありがとうございます！
          </p>
          <button type="button" onClick={handleReset} className="btn-senior-primary w-full text-2xl py-5">
            次の方の受付へ
          </button>
        </div>
      </div>
    );
  }

  // ===== スキャン完了画面 =====
  if (step === "scan-done" && scanDoneTicket) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-purple-50 to-white px-6">
        <div className="max-w-md w-full text-center">
          <div className="text-8xl mb-6">🎫</div>
          <h2 className="text-3xl font-black text-purple-700 mb-3">チェックイン完了！</h2>
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-purple-200">
            <p className="text-2xl font-bold text-gray-800 mb-2">
              {scanDoneTicket.member_name ?? "不明"} さん
            </p>
            <div className="bg-purple-50 rounded-xl p-4 mt-3">
              <p className="text-sm text-gray-500">バーコードID</p>
              <p className="font-mono text-xl font-bold text-purple-700">{scanDoneTicket.barcode_id}</p>
            </div>
            <div className="bg-green-50 rounded-xl p-4 mt-3">
              <p className="text-sm text-gray-500">回数券金額</p>
              <p className="text-3xl font-black text-green-700">¥{scanDoneTicket.fee_unit.toLocaleString()}</p>
            </div>
          </div>
          <p className="text-lg text-gray-600 mb-8">
            回数券を回収してください。<br />ご利用ありがとうございます！
          </p>
          <button type="button" onClick={handleReset} className="btn-senior-primary w-full text-2xl py-5">
            次の方の受付へ
          </button>
        </div>
      </div>
    );
  }

  // ===== 名前検索タブ：回数券バーコード照合入力画面 =====
  if (step === "ticket-scan" && selectedMember) {
    return (
      <div className="flex flex-col h-full">
        {/* ヘッダー */}
        <div className="bg-white border-b border-gray-200 px-4 py-3 shadow-sm flex-shrink-0">
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            <button type="button" onClick={() => setStep("fee-confirm")} className="text-gray-500 hover:text-gray-700 text-2xl">←</button>
            <div>
              <p className="text-sm text-gray-500">回数券照合</p>
              <p className="text-xl font-bold text-gray-800">{selectedMember.name} さん</p>
            </div>
          </div>
        </div>
        {/* スキャン入力 */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 bg-gradient-to-b from-purple-50 to-white">
          <div className="max-w-md w-full">
            <div className="text-center mb-8">
              <div className="text-7xl mb-4">🎫</div>
              <h2 className="text-2xl font-black text-purple-700 mb-2">回数券のバーコードをスキャン</h2>
              <p className="text-gray-500">{selectedMember.name} さんの回数券をスキャナーで読み取るか、IDを入力してください</p>
            </div>
            <div className="bg-white rounded-2xl shadow-md p-6 border border-purple-100">
              <label className="block text-sm font-bold text-gray-700 mb-2">バーコードID</label>
              <div className="flex gap-2">
                <input
                  ref={ticketBarcodeRef}
                  type="text"
                  value={ticketBarcodeInput}
                  onChange={(e) => { setTicketBarcodeInput(e.target.value.toUpperCase()); setTicketScanError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleTicketScan(); }}
                  onFocus={handleFocus}
                  placeholder="スキャンまたは手入力..."
                  className="flex-1 text-xl px-4 py-3 border-2 border-purple-300 rounded-xl
                             focus:border-purple-500 focus:outline-none focus:ring-3 focus:ring-purple-100
                             font-mono uppercase"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => handleTicketScan()}
                  disabled={isProcessing || !ticketBarcodeInput.trim()}
                  className="px-5 py-3 bg-purple-600 text-white rounded-xl font-bold text-lg
                             hover:bg-purple-700 disabled:opacity-50 transition-colors"
                >
                  照合
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">※ スキャナーはEnterキーで自動送信されます</p>
              {ticketScanError && (
                <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 font-bold text-sm">
                  ✗ {ticketScanError}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setStep("fee-confirm")}
              className="btn-senior-outline w-full mt-4"
            >
              ← 料金確認に戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== 名前検索タブ：回数券照合確認画面 =====
  if (step === "ticket-scan-confirm" && selectedMember && ticketScanned) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-purple-50 to-white px-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-purple-200">
            <h2 className="text-xl font-bold text-purple-700 mb-4 pb-2 border-b border-purple-100">
              🎫 回数券確認
            </h2>
            <div className="space-y-3">
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">利用者</p>
                <p className="text-xl font-bold text-blue-800">{selectedMember.name} さん</p>
                <p className="text-sm text-gray-500">{selectedMember.name_kana}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">バーコードID</p>
                <p className="font-mono text-xl font-bold text-gray-800">{ticketScanned.barcode_id}</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-4 text-center">
                <p className="text-sm text-gray-500">回数券金額</p>
                <p className="text-4xl font-black text-purple-700">¥{ticketScanned.fee_unit.toLocaleString()}</p>
              </div>
              <div className="bg-green-50 rounded-xl p-3 text-center">
                <p className="text-green-700 font-bold">✅ 有効な回数券です</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTicketScanCheckIn}
            disabled={isProcessing}
            className="btn-senior-primary w-full text-2xl py-5 mb-3"
            style={{ backgroundColor: "#7c3aed" }}
          >
            {isProcessing ? "処理中..." : "🎫 回数券を使用してチェックイン"}
          </button>
          <button
            type="button"
            onClick={() => { setStep("ticket-scan"); setTicketScanned(null); setTicketBarcodeInput(""); }}
            className="btn-senior-outline w-full"
          >
            ← スキャンに戻る
          </button>
        </div>
      </div>
    );
  }

  // ===== スキャン照合結果確認画面 =====
  if (step === "scan-confirm" && scannedTicket) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-gradient-to-b from-purple-50 to-white px-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-purple-200">
            <h2 className="text-xl font-bold text-purple-700 mb-4 pb-2 border-b border-purple-100">
              🎫 回数券確認
            </h2>
            <div className="space-y-3">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">バーコードID</p>
                <p className="font-mono text-xl font-bold text-gray-800">{scannedTicket.barcode_id}</p>
              </div>
              {scannedTicket.member_name && (
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500">登録利用者</p>
                  <p className="text-xl font-bold text-blue-800">{scannedTicket.member_name}</p>
                </div>
              )}
              <div className="bg-purple-50 rounded-xl p-4 text-center">
                <p className="text-sm text-gray-500">回数券金額</p>
                <p className="text-4xl font-black text-purple-700">
                  ¥{scannedTicket.fee_unit.toLocaleString()}
                </p>
              </div>
              <div className="bg-green-50 rounded-xl p-3 text-center">
                <p className="text-green-700 font-bold">✅ 有効な回数券です</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleScanCheckIn}
            disabled={isProcessing}
            className="btn-senior-primary w-full text-2xl py-5 mb-3"
            style={{ backgroundColor: "#7c3aed" }}
          >
            {isProcessing ? "処理中..." : "🎫 回数券を使用してチェックイン"}
          </button>
          <button
            type="button"
            onClick={() => { setStep("scan-input"); setScannedTicket(null); setBarcodeInput(""); }}
            className="btn-senior-outline w-full"
          >
            ← 検索に戻る
          </button>
        </div>
      </div>
    );
  }

  // ===== 料金確認画面 =====
  if (step === "fee-confirm" && selectedMember) {
    const age = calcAge(selectedMember.birth_date);
    const { fee, breakdown, isFree } = calcFee({
      age,
      residence: selectedMember.residence,
      uses_power_rehab: selectedMember.uses_power_rehab,
    });
    const hasTickets = selectedMember.ticket_count > 0;

    return (
      <div className="flex flex-col h-full overflow-y-auto bg-gradient-to-b from-orange-50 to-white">
        <div className="max-w-2xl mx-auto w-full px-6 py-8 flex flex-col gap-5">

          {/* 利用者情報 */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
            <h2 className="text-xl font-bold text-gray-700 mb-4 pb-2 border-b-2 border-orange-200">
              👤 利用者確認
            </h2>
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-2xl flex-shrink-0
                ${selectedMember.gender === "male" ? "bg-blue-500" : selectedMember.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
                {selectedMember.name.charAt(0)}
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{selectedMember.name}</p>
                <p className="text-base text-gray-500">{selectedMember.name_kana}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: "年齢",       value: `${age}歳` },
                { label: "在住区分",   value: RESIDENCE_LABELS[selectedMember.residence] },
                { label: "パワリハ",   value: selectedMember.uses_power_rehab ? "利用する" : "利用しない" },
                { label: "回数券残数", value: `${selectedMember.ticket_count}枚` },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-50 rounded-lg px-4 py-2">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-base font-bold text-gray-800">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 料金表示 */}
          <div className={`bg-white rounded-2xl shadow-md border-2 p-6 text-center ${
            isFree ? "border-green-300" : "border-orange-300"
          }`}>
            <h2 className="text-xl font-bold text-gray-700 mb-3">💴 都度利用料金</h2>
            {isFree ? (
              <>
                <p className="text-6xl font-black text-green-600 mb-2">無料</p>
                <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2 inline-block font-bold">
                  {breakdown}
                </p>
              </>
            ) : (
              <>
                <p className="text-6xl font-black text-orange-600 mb-2">
                  ¥{fee.toLocaleString()}
                </p>
                <p className="text-sm text-gray-500 bg-gray-50 rounded-lg px-3 py-2 inline-block">
                  {breakdown}
                </p>
              </>
            )}
          </div>

          {/* アクションボタン */}
          <div className="flex flex-col gap-3">
            {/* 都度利用 or 無料チェックイン */}
            <button
              type="button"
              onClick={handleCheckInDrop}
              disabled={isProcessing}
              className="btn-senior-primary w-full text-2xl py-5"
            >
              {isProcessing ? "処理中..." : isFree ? "✅ チェックイン（無料）" : "✅ 料金を受け取りチェックイン"}
            </button>

            {/* 回数券利用ボタン（回数券がある場合のみ表示） */}
            {!isFree && hasTickets && (
              <button
                type="button"
                onClick={handleCheckInTicket}
                disabled={isProcessing}
                className="w-full text-2xl py-5 rounded-2xl font-bold border-2 border-purple-400 text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors"
              >
                🎫 回数券を使用してチェックイン（残{selectedMember.ticket_count}枚）
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="btn-senior-outline w-full"
            >
              ← 検索に戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== スキャン入力画面 =====
  if (tab === ("scan" as TabMode) || step === "scan-input") {
    return (
      <div className="flex flex-col h-full">
        {/* タブ */}
        <div className="flex border-b border-gray-200 bg-white flex-shrink-0">
          <button
            type="button"
            onClick={() => { setTab("name"); setStep("search"); setScanError(""); }}
            className={`flex-1 py-4 text-base font-bold transition-colors ${
              tab === "name"
                ? "text-orange-600 border-b-2 border-orange-500 bg-orange-50"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            🔍 名前で検索
          </button>
          <button
            type="button"
            onClick={() => { setTab("scan"); setStep("scan-input"); setTimeout(() => barcodeRef.current?.focus(), 100); }}
            className={`flex-1 py-4 text-base font-bold transition-colors ${
              tab === "scan"
                ? "text-purple-600 border-b-2 border-purple-500 bg-purple-50"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            🎫 回数券スキャン
          </button>
        </div>

        {/* スキャン入力エリア */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 bg-gradient-to-b from-purple-50 to-white">
          <div className="max-w-md w-full">
            <div className="text-center mb-8">
              <div className="text-7xl mb-4">🎫</div>
              <h2 className="text-2xl font-black text-purple-700 mb-2">回数券バーコードをスキャン</h2>
              <p className="text-gray-500">スキャナーで読み取るか、バーコードIDを入力してください</p>
            </div>

            <div className="bg-white rounded-2xl shadow-md p-6 border border-purple-100">
              <label className="block text-sm font-bold text-gray-700 mb-2">バーコードID</label>
              <div className="flex gap-2">
                <input
                  ref={barcodeRef}
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => { setBarcodeInput(e.target.value.toUpperCase()); setScanError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleScan(); }}
                  onFocus={handleFocus}
                  placeholder="スキャンまたは手入力..."
                  className="flex-1 text-xl px-4 py-3 border-2 border-purple-300 rounded-xl
                             focus:border-purple-500 focus:outline-none focus:ring-3 focus:ring-purple-100
                             font-mono uppercase"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => handleScan()}
                  disabled={isProcessing || !barcodeInput.trim()}
                  className="px-5 py-3 bg-purple-600 text-white rounded-xl font-bold text-lg
                             hover:bg-purple-700 disabled:opacity-50 transition-colors"
                >
                  照合
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">※ スキャナーはEnterキーで自動送信されます</p>

              {/* エラー表示 */}
              {scanError && (
                <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 font-bold text-sm">
                  ✗ {scanError}
                </div>
              )}
            </div>

            {/* 操作ガイド */}
            <div className="mt-6 bg-purple-50 rounded-xl p-4 text-sm text-purple-700">
              <p className="font-bold mb-2">📋 回数券スキャンの流れ</p>
              <ol className="space-y-1 list-decimal list-inside text-gray-600">
                <li>利用者から回数券を受け取る</li>
                <li>バーコードをスキャナーで読み取る</li>
                <li>有効確認後、チェックインボタンを押す</li>
                <li>使用済みになった回数券を回収する</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===== 検索画面（デフォルト・名前タブ） =====
  return (
    <div className="flex flex-col h-full">
      {/* タブ */}
      <div className="flex border-b border-gray-200 bg-white flex-shrink-0">
        <button
          type="button"
          onClick={() => { setTab("name"); setStep("search"); }}
          className={`flex-1 py-4 text-base font-bold transition-colors ${
            tab === "name"
              ? "text-orange-600 border-b-2 border-orange-500 bg-orange-50"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          🔍 名前で検索
        </button>
        <button
          type="button"
          onClick={() => { setTab("scan"); setStep("scan-input"); setTimeout(() => barcodeRef.current?.focus(), 100); }}
          className={`flex-1 py-4 text-base font-bold transition-colors ${
            tab === "scan"
              ? "text-purple-600 border-b-2 border-purple-500 bg-purple-50"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          🎫 回数券スキャン
        </button>
      </div>

      {/* 検索バー */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 shadow-sm flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <p className="text-base font-bold text-gray-600 mb-2">
            🔍 利用者を名前で検索してください
          </p>
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={handleFocus}
              placeholder="名前またはふりがなを入力..."
              className="w-full text-xl px-5 py-4 pr-14 border-2 border-orange-300 rounded-xl
                         focus:border-orange-500 focus:outline-none focus:ring-3 focus:ring-orange-100"
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => handleSearch("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-2xl"
              >✕</button>
            )}
          </div>
          <p className="text-sm text-gray-400 mt-1 text-center">
            {isLoading ? "検索中..." : `${results.length}件`}
          </p>
        </div>
      </div>

      {/* 利用者リスト */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="max-w-2xl mx-auto">
          {!isLoading && results.length === 0 && (
            <div className="text-center py-10">
              <p className="text-5xl mb-4">🔍</p>
              <p className="text-xl text-gray-500 mb-2">
                {query ? `「${query}」に一致する方が見つかりません` : "利用者が登録されていません"}
              </p>
              <p className="text-base text-gray-400 mb-6">
                初めてご利用の方は、新規登録を行ってください
              </p>
              <button
                type="button"
                onClick={() => setStep("new-register")}
                className="btn-senior-primary"
              >
                📝 新規登録してチェックインへ
              </button>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <ul className="space-y-3">
              {results.map((member) => {
                const age = calcAge(member.birth_date);
                return (
                  <li key={member.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectMember(member)}
                      className="w-full bg-white rounded-2xl shadow-md border border-gray-100 p-4
                                 hover:shadow-lg hover:border-orange-200 transition-all duration-150
                                 text-left active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl flex-shrink-0
                          ${member.gender === "male" ? "bg-blue-500" : member.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
                          {member.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xl font-bold text-gray-800">{member.name}</p>
                          <p className="text-sm text-gray-500">
                            {member.name_kana}　{age}歳 ・ {RESIDENCE_LABELS[member.residence]}
                            {member.uses_power_rehab ? " ・ パワリハあり" : ""}
                            {member.ticket_count > 0 ? ` ・ 🎫${member.ticket_count}枚` : ""}
                          </p>
                        </div>
                        <div className="flex-shrink-0 bg-orange-500 text-white px-4 py-2 rounded-xl font-bold text-base">
                          選択 →
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {isLoading && (
            <div className="text-center py-10 text-gray-400">読み込み中...</div>
          )}
        </div>
      </div>

      {/* フッター：名簿なし */}
      <div className="bg-white border-t border-gray-200 px-4 py-3 shadow-lg flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => setStep("new-register")}
            className="btn-senior-outline w-full"
          >
            📝 名簿にない方（新規登録）
          </button>
        </div>
      </div>
    </div>
  );
};

export default CheckInPage;
