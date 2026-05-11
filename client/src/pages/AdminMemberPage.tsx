// ========================================
// 管理者専用 利用者管理画面
// 利用者の新規登録・編集・削除・利用履歴確認を管理者のみが行える
// ========================================

import React, { useState, useEffect, useCallback } from "react";
import type { Member, Screen, UsageHistory } from "../types";
import { GENDER_LABELS, RESIDENCE_LABELS, calcAge } from "../types";
import { getAllMembers, searchMembers, deleteMember, getUsageHistory } from "../db";
import MemberFormPage from "./MemberFormPage";

interface AdminMemberPageProps {
  onNavigate: (screen: Screen, memberId?: number) => void;
}

type SubView = "list" | "register" | "edit" | "history";

const AdminMemberPage: React.FC<AdminMemberPageProps> = ({ onNavigate }) => {
  const [subView, setSubView] = useState<SubView>("list");
  const [editMemberId, setEditMemberId] = useState<number | undefined>(undefined);
  const [historyMember, setHistoryMember] = useState<Member | null>(null);
  const [historyList, setHistoryList] = useState<UsageHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadMembers = useCallback(async (q: string) => {
    setIsLoading(true);
    try {
      const result = q.trim() === ""
        ? await getAllMembers()
        : await searchMembers(q.trim());
      setMembers(result);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers(query);
  }, []);

  const handleSearch = (q: string) => {
    setQuery(q);
    loadMembers(q);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMember(deleteTarget.id);
      setDeleteMsg({ type: "success", text: `${deleteTarget.name}さんのデータを削除しました` });
      setDeleteTarget(null);
      loadMembers(query);
      setTimeout(() => setDeleteMsg(null), 3000);
    } catch {
      setDeleteMsg({ type: "error", text: "削除に失敗しました" });
      setDeleteTarget(null);
      setTimeout(() => setDeleteMsg(null), 3000);
    }
  };

  const handleShowHistory = async (member: Member) => {
    setHistoryMember(member);
    setHistoryLoading(true);
    setSubView("history");
    try {
      const list = await getUsageHistory(member.id);
      setHistoryList(list);
    } finally {
      setHistoryLoading(false);
    }
  };

  // フォーム完了後にリストへ戻る
  const handleFormDone = (screen: Screen, memberId?: number) => {
    if (screen === "member-detail" || screen === "member-search" || screen === "home") {
      setSubView("list");
      loadMembers(query);
    } else {
      onNavigate(screen, memberId);
    }
  };

  // 新規登録フォーム
  if (subView === "register") {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="bg-orange-50 border-b border-orange-200 px-4 py-2 flex items-center gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSubView("list")}
            className="text-orange-700 font-bold text-sm underline"
          >
            ← 利用者一覧に戻る
          </button>
          <span className="text-orange-700 font-bold text-sm">新規利用者登録</span>
        </div>
        <div className="flex-1 overflow-hidden">
          <MemberFormPage mode="register" onNavigate={handleFormDone} />
        </div>
      </div>
    );
  }

  // 編集フォーム
  if (subView === "edit" && editMemberId) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="bg-orange-50 border-b border-orange-200 px-4 py-2 flex items-center gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSubView("list")}
            className="text-orange-700 font-bold text-sm underline"
          >
            ← 利用者一覧に戻る
          </button>
          <span className="text-orange-700 font-bold text-sm">利用者情報の編集</span>
        </div>
        <div className="flex-1 overflow-hidden">
          <MemberFormPage mode="edit" memberId={editMemberId} onNavigate={handleFormDone} />
        </div>
      </div>
    );
  }

  // 利用履歴画面
  if (subView === "history" && historyMember) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        {/* ヘッダー */}
        <div className="bg-orange-50 border-b border-orange-200 px-4 py-2 flex items-center gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSubView("list")}
            className="text-orange-700 font-bold text-sm underline"
          >
            ← 利用者一覧に戻る
          </button>
          <span className="text-orange-700 font-bold text-sm">利用履歴</span>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="max-w-2xl mx-auto flex flex-col gap-4">
            {/* 利用者情報 */}
            <div className="card-senior">
              <div className="flex items-center gap-4">
                <div className={`
                  w-14 h-14 rounded-full flex items-center justify-center
                  text-white font-bold text-2xl flex-shrink-0
                  ${historyMember.gender === "male" ? "bg-blue-500" :
                    historyMember.gender === "female" ? "bg-pink-500" : "bg-gray-500"}
                `}>
                  {historyMember.name.charAt(0)}
                </div>
                <div className="flex-1">
                  <p className="text-xl font-bold text-gray-800">{historyMember.name}</p>
                  <p className="text-sm text-gray-500">
                    {calcAge(historyMember.birth_date)}歳 ・ {GENDER_LABELS[historyMember.gender]} ・ {RESIDENCE_LABELS[historyMember.residence]}
                  </p>
                  <p className="text-sm text-gray-400">回数券残数：{historyMember.ticket_count}枚</p>
                </div>
              </div>
            </div>

            {/* 履歴リスト */}
            {historyLoading ? (
              <div className="text-center py-8 text-gray-400 text-lg">読み込み中...</div>
            ) : historyList.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-5xl mb-3">📋</p>
                <p className="text-lg text-gray-500">利用履歴がありません</p>
              </div>
            ) : (
              <div className="card-senior">
                <h2 className="section-title">利用履歴（直近{historyList.length}件）</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="border border-gray-200 px-2 py-2 text-left">日時</th>
                        <th className="border border-gray-200 px-2 py-2 text-center">種別</th>
                        <th className="border border-gray-200 px-2 py-2 text-right">金額</th>
                        <th className="border border-gray-200 px-2 py-2 text-center">回数券</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyList.map((h) => (
                        <tr key={h.id} className="bg-white hover:bg-gray-50">
                          <td className="border border-gray-200 px-2 py-2 text-xs text-gray-600">{h.used_at}</td>
                          <td className="border border-gray-200 px-2 py-2 text-center">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              h.note === "パワーリハビリ" ? "bg-purple-100 text-purple-700" :
                              h.note === "回数券利用" ? "bg-green-100 text-green-700" :
                              h.fee === 0 ? "bg-gray-100 text-gray-600" :
                              "bg-orange-100 text-orange-700"
                            }`}>
                              {h.note || "都度利用"}
                            </span>
                          </td>
                          <td className="border border-gray-200 px-2 py-2 text-right font-bold">
                            {h.fee > 0 ? `${h.fee}円` : "—"}
                          </td>
                          <td className="border border-gray-200 px-2 py-2 text-center text-gray-500">
                            {h.ticket_used > 0 ? `${h.ticket_used}枚` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-400 mt-2 text-right">※ 直近20件を表示</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 利用者一覧
  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* メッセージ */}
      {deleteMsg && (
        <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-xl shadow-xl text-lg font-bold ${
          deleteMsg.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
        }`} role="alert">
          {deleteMsg.type === "success" ? "✅ " : "⚠ "}{deleteMsg.text}
        </div>
      )}

      {/* 検索バー */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 shadow-sm flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-xl">🔍</span>
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="名前またはふりがなを入力..."
              className="w-full text-xl pl-12 pr-12 py-4 border-2 border-orange-300 rounded-xl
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
          <p className="text-sm text-gray-400 mt-2 text-center">
            {isLoading ? "検索中..." : `${members.length}件が見つかりました`}
          </p>
        </div>
      </div>

      {/* 利用者リスト */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="max-w-2xl mx-auto">

          {/* 空状態 */}
          {!isLoading && members.length === 0 && (
            <div className="text-center py-16">
              <p className="text-6xl mb-4">👤</p>
              <p className="text-xl text-gray-500 font-medium">
                {query ? `「${query}」に一致する利用者が見つかりません` : "利用者が登録されていません"}
              </p>
            </div>
          )}

          {/* 利用者カード一覧 */}
          {!isLoading && members.length > 0 && (
            <ul className="space-y-3">
              {members.map((member) => (
                <li key={member.id}>
                  <div className="card-senior">
                    <div className="flex items-center gap-4">
                      {/* アバター */}
                      <div className={`
                        w-14 h-14 rounded-full flex items-center justify-center
                        text-white font-bold text-2xl flex-shrink-0
                        ${member.gender === "male" ? "bg-blue-500" :
                          member.gender === "female" ? "bg-pink-500" : "bg-gray-500"}
                      `}>
                        {member.name.charAt(0)}
                      </div>

                      {/* 情報 */}
                      <div className="flex-1 min-w-0">
                        <p className="text-xl font-bold text-gray-800">{member.name}</p>
                        <p className="text-base text-gray-500">{member.name_kana}</p>
                        <p className="text-sm text-gray-400">
                          {calcAge(member.birth_date)}歳 ・ {GENDER_LABELS[member.gender]} ・ {RESIDENCE_LABELS[member.residence]}
                        </p>
                      </div>

                      {/* 回数券残枚数 */}
                      <div className={`
                        text-center px-3 py-2 rounded-xl flex-shrink-0
                        ${member.ticket_count > 0
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-600"
                        }
                      `}>
                        <div className="text-xs font-medium">残り</div>
                        <div className="text-2xl font-bold leading-none">{member.ticket_count}</div>
                        <div className="text-xs font-medium">枚</div>
                      </div>
                    </div>

                    {/* 操作ボタン */}
                    <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => handleShowHistory(member)}
                        className="flex-1 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-sm flex items-center justify-center gap-1 transition-colors"
                      >
                        📋 履歴
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditMemberId(member.id); setSubView("edit"); }}
                        className="flex-1 py-2 px-3 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-sm flex items-center justify-center gap-1 transition-colors"
                      >
                        ✏️ 編集
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(member)}
                        className="flex-1 py-2 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm flex items-center justify-center gap-1 transition-colors"
                      >
                        🗑️ 削除
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 新規登録ボタン（フッター） */}
      <div className="bg-white border-t border-gray-200 px-4 py-3 shadow-lg flex-shrink-0">
        <div className="max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => setSubView("register")}
            className="btn-senior-primary w-full"
          >
            📝 新規利用者を登録する
          </button>
        </div>
      </div>

      {/* 削除確認モーダル */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full">
            <h3 className="text-2xl font-bold text-red-600 mb-4 text-center">⚠ 削除の確認</h3>
            <p className="text-lg text-gray-700 text-center mb-6">
              <strong>{deleteTarget.name}</strong> さんのデータを削除しますか？<br />
              <span className="text-red-600 font-bold">この操作は元に戻せません。</span>
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-senior-outline flex-1"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="btn-senior-danger flex-1"
              >
                削除する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMemberPage;
