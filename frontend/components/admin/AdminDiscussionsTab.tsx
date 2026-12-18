"use client";

import Link from "next/link";
import { Loader2, Search, Trash2 } from "lucide-react";
import type { AdminDiscussionItem } from "@/lib/api";

interface AdminDiscussionsTabProps {
  discussions: AdminDiscussionItem[];
  loading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  onDelete: (id: string) => Promise<void>;
}

export function AdminDiscussionsTab({
  discussions,
  loading,
  search,
  onChangeSearch,
  onDelete,
}: AdminDiscussionsTabProps) {
  return (
    <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/[0.08] mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">Community Discussions Moderation</h2>
          <p className="text-xs text-neutral-400">
            Review discussions, investigate spam, and remove violating posts.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Filter discussions..."
            className="w-full rounded-lg border border-white/10 bg-white/[0.03] pl-8 pr-3 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
        </div>
      ) : discussions.length === 0 ? (
        <div className="text-center py-12 text-xs text-neutral-400">No discussions match your filter.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] text-neutral-400 font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Title & Category</th>
                <th className="py-2.5 px-3">Author</th>
                <th className="py-2.5 px-3">Upvotes</th>
                <th className="py-2.5 px-3">Replies</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {discussions.map((d) => (
                <tr key={d.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-3">
                    <Link
                      href={`/discussions/${d.id}`}
                      target="_blank"
                      className="font-semibold text-white hover:underline line-clamp-1"
                    >
                      {d.title}
                    </Link>
                    <span className="text-[10px] text-neutral-500 uppercase font-mono">{d.category}</span>
                  </td>
                  <td className="py-3 px-3 font-mono text-neutral-300">@{d.author.username}</td>
                  <td className="py-3 px-3 font-mono">{d.upvoteCount}</td>
                  <td className="py-3 px-3 font-mono">{d.replyCount}</td>
                  <td className="py-3 px-3 text-neutral-400">
                    {new Date(d.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => void onDelete(d.id)}
                      className="p-1 text-neutral-400 hover:text-red-400 cursor-pointer"
                      title="Delete thread"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
