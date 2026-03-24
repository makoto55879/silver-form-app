// ========================================
// 利用者詳細画面
// ========================================

import React, { useState, useEffect } from "react";
import type { Member, UsageHistory, Screen } from "../types";
import { GENDER_LABELS, RESIDENCE_LABELS, calcAge } from "../types";
import { getMemberById, getUsageHistory, addTickets, deleteMember } from "../db";

interface MemberDetailPageProps {
  memberId: number;
  onNavigate: (screen: Screen, memberId?: number) => void;
}

const MemberDetailPage: React.FC<MemberDetailPageProps> = ({ memberId, onNavigate }) => {
  const [member, setMember] = useState<Member | null>(null);
  const [history, setHistory] = useState<UsageHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showAddTicket, setShowAddTicket] = useState(false);
  const [addTicketCount, setAddTicketCount] = useState(10);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [m, h] = await Promise.all([getMemberById(memberId), getUsageHistory(memberId)]);
      setMember(m);
      setHistory(h);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [memberId]);

  const showMsg = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleAddTickets = async () => {
    try {
      await addTickets(memberId, addTicketCount);
      await loadData();
      setShowAddTicket(false);
      showMsg("success", `回数券を${addTicketCount}枚追加しました`);
    } catch { showMsg("error", "回数券の追加に失敗しました"); }
  };

  const handleDelete = async () => {
    try {
      await deleteMember(memberId);
      onNavigate("member-search");
    } catch { showMsg("error", "削除に失敗しました"); setShowDeleteConfirm(false); }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center h-full">
      <p className="text-xl text-gray-500">読み込み中...</p>
    </div>
  );

  if (!member) return (
    <div className="flex flex-col items-center justify-center h-full gap-4">
      <p className="text-xl text-gray-500">利用者が見つかりません</p>
      <button type="button" onClick={() => onNavigate("member-search")} className="btn-senior-outline">一覧に戻る</button>
    </div>
  );

  const age = calcAge(member.birth_date);

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full px-4 py-5 space-y-4">

        {/* メッセージ */}
        {message && (
          <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-xl shadow-xl text-lg font-bold ${message.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"}`} role="alert">
            {message.type === "success" ? "✅ " : "⚠ "}{message.text}
          </div>
        )}

        {/* 利用者情報カード */}
        <div className="card-senior">
          <div className="flex items-start gap-4">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-3xl flex-shrink-0 ${member.gender === "male" ? "bg-blue-500" : member.gender === "female" ? "bg-pink-500" : "bg-gray-500"}`}>
              {member.name.charAt(0)}
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-800">{member.name}</h2>
              <p className="text-base text-gray-500">{member.name_kana}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {[
                  `${age}歳`,
                  GENDER_LABELS[member.gender],
                  RESIDENCE_LABELS[member.residence],
                  member.uses_power_rehab ? "💪 パワリハあり" : "",
                  member.phone ? `📞 ${member.phone}` : "",
                ].filter(Boolean).map((t, i) => (
                  <span key={i} className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-sm">{t}</span>
                ))}
              </div>
              {member.memo && (
                <p className="mt-2 text-sm text-gray-600 bg-yellow-50 px-3 py-2 rounded-lg border border-yellow-200">
                  📋 {member.memo}
                </p>
              )}
            </div>
          </div>

          {/* 生年月日 */}
          <div className="mt-3 text-sm text-gray-500 bg-gray-50 rounded-lg px-4 py-2">
            生年月日：{member.birth_date}（{age}歳）
          </div>

          {/* 回数券残枚数（将来の回数券機能用） */}
          {member.ticket_count > 0 && (
            <div className="mt-4 p-4 rounded-xl text-center bg-green-50 border-2 border-green-300">
              <p className="text-sm text-gray-600 mb-1">回数券 残り枚数</p>
              <p className="text-5xl font-bold text-green-700">
                {member.ticket_count}<span className="text-xl font-normal ml-1">枚</span>
              </p>
            </div>
          )}
        </div>

        {/* アクションボタン */}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setShowAddTicket(true)}
            className="btn-senior bg-blue-600 hover:bg-blue-700 text-white rounded-xl p-5 flex flex-col items-center gap-2">
            <span className="text-3xl">🎫</span>
            <span className="text-lg font-bold">回数券を追加</span>
            <span className="text-xs opacity-80">購入時に使用</span>
          </button>
          <button type="button" onClick={() => onNavigate("member-edit", member.id)}
            className="btn-senior bg-gray-600 hover:bg-gray-700 text-white rounded-xl p-5 flex flex-col items-center gap-2">
            <span className="text-3xl">✏️</span>
            <span className="text-lg font-bold">情報を編集</span>
          </button>
          <button type="button" onClick={() => onNavigate("usage-checkin")}
            className="btn-senior bg-orange-500 hover:bg-orange-600 text-white rounded-xl p-5 flex flex-col items-center gap-2 col-span-2">
            <span className="text-3xl">✅</span>
            <span className="text-lg font-bold">チェックインへ</span>
            <span className="text-xs opacity-80">都度利用受付</span>
          </button>
          <button type="button" onClick={() => setShowDeleteConfirm(true)}
            className="btn-senior bg-red-600 hover:bg-red-700 text-white rounded-xl p-5 flex flex-col items-center gap-2 col-span-2">
            <span className="text-3xl">🗑️</span>
            <span className="text-lg font-bold">削除する</span>
          </button>
        </div>

        {/* 利用履歴 */}
        <div className="card-senior">
          <h3 className="section-title">利用履歴（直近20件）</h3>
          {history.length === 0 ? (
            <p className="text-gray-500 text-base">利用履歴がありません</p>
          ) : (
            <ul className="space-y-2">
              {history.map((h) => (
                <li key={h.id} className="flex items-center gap-3 py-2 border-b border-gray-100 last:border-0">
                  <span className="text-xl">✅</span>
                  <div className="flex-1">
                    <p className="text-base font-medium text-gray-700">{h.used_at}</p>
                    {h.note && <p className="text-sm text-gray-500">{h.note}</p>}
                  </div>
                  {h.fee > 0 && (
                    <span className="text-sm font-bold text-orange-600">¥{h.fee.toLocaleString()}</span>
                  )}
                  {h.ticket_used > 0 && (
                    <span className="text-sm text-gray-500">-{h.ticket_used}枚</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 回数券追加モーダル */}
      {showAddTicket && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full">
            <h3 className="text-2xl font-bold text-gray-800 mb-6 text-center">🎫 回数券を追加</h3>
            <div className="flex items-center justify-center gap-4 mb-6">
              <button type="button" onClick={() => setAddTicketCount(Math.max(1, addTicketCount - 1))} className="dial-btn">−</button>
              <div className="dial-value">{addTicketCount}<span className="text-lg font-normal ml-1">枚</span></div>
              <button type="button" onClick={() => setAddTicketCount(Math.min(100, addTicketCount + 1))} className="dial-btn">＋</button>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setShowAddTicket(false)} className="btn-senior-outline flex-1">キャンセル</button>
              <button type="button" onClick={handleAddTickets} className="btn-senior-primary flex-1">追加する</button>
            </div>
          </div>
        </div>
      )}

      {/* 削除確認モーダル */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full">
            <h3 className="text-2xl font-bold text-red-600 mb-4 text-center">⚠ 削除の確認</h3>
            <p className="text-lg text-gray-700 text-center mb-6">
              <strong>{member.name}</strong> さんのデータを削除しますか？<br />
              <span className="text-red-600 font-bold">この操作は元に戻せません。</span>
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setShowDeleteConfirm(false)} className="btn-senior-outline flex-1">キャンセル</button>
              <button type="button" onClick={handleDelete} className="btn-senior-danger flex-1">削除する</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MemberDetailPage;
