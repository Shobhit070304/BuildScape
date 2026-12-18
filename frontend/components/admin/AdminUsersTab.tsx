"use client";

import Image from "next/image";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import type { AdminUserItem } from "@/lib/api";

interface AdminUsersTabProps {
  users: AdminUserItem[];
  loading: boolean;
  search: string;
  currentUserEmail: string;
  togglingRole: string | null;
  onChangeSearch: (value: string) => void;
  onToggleRole: (userId: string, role: "user" | "admin") => Promise<void>;
}

export function AdminUsersTab({
  users,
  loading,
  search,
  currentUserEmail,
  togglingRole,
  onChangeSearch,
  onToggleRole,
}: AdminUsersTabProps) {
  return (
    <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/[0.08] mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">Registered User Accounts</h2>
          <p className="text-xs text-neutral-400">
            Search users, view progress enrollments, and toggle admin permissions.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search name, username, email..."
            className="w-full rounded-lg border border-white/10 bg-white/[0.03] pl-8 pr-3 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-12 text-xs text-neutral-400">No users found.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] text-neutral-400 font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-3">User</th>
                <th className="py-2.5 px-3">Email</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Enrolled</th>
                <th className="py-2.5 px-3">Completed</th>
                <th className="py-2.5 px-3">Joined</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-3">
                    <Link
                      href={`/profile/${u.username}`}
                      target="_blank"
                      className="flex items-center gap-2 hover:underline"
                    >
                      {u.avatar ? (
                        <Image src={u.avatar} alt={u.name} width={22} height={22} className="rounded-full" />
                      ) : (
                        <div className="h-5.5 w-5.5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold">
                          {u.name.slice(0, 1)}
                        </div>
                      )}
                      <div>
                        <span className="font-semibold text-white block">{u.name}</span>
                        <span className="text-[10px] text-neutral-500 font-mono">@{u.username}</span>
                      </div>
                    </Link>
                  </td>
                  <td className="py-3 px-3 font-mono text-neutral-400">{u.email}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        u.role === "admin"
                          ? "bg-purple-950/40 border border-purple-500/30 text-purple-300"
                          : "bg-white/[0.04] border border-white/10 text-neutral-300"
                      }`}
                    >
                      {u.role.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono">{u.enrolledCount}</td>
                  <td className="py-3 px-3 font-mono">{u.completedCount}</td>
                  <td className="py-3 px-3 text-neutral-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      disabled={togglingRole === u.id || u.email === currentUserEmail}
                      onClick={() => void onToggleRole(u.id, u.role)}
                      className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-neutral-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 cursor-pointer"
                    >
                      {togglingRole === u.id ? "Updating..." : u.role === "admin" ? "Demote" : "Make Admin"}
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
