"use client";

import { Download, Save, Trash2 } from "lucide-react";
import { MarkdownContent } from "../MarkdownContent";
import { WorkspaceDialog } from "./WorkspaceDialog";

interface PhaseNotesDrawerProps {
  note: string;
  savedNote: string;
  noteLoading: boolean;
  noteSaving: boolean;
  noteMessage: string;
  noteMode: "write" | "preview";
  exportingAllNotes: boolean;
  onChangeNote: (val: string) => void;
  onChangeMode: (mode: "write" | "preview") => void;
  onSave: () => Promise<void>;
  onClear: () => Promise<void>;
  onExportCurrent: () => void;
  onExportAll: () => Promise<void>;
  onClose: () => void;
}

export function PhaseNotesDrawer({
  note,
  savedNote,
  noteLoading,
  noteSaving,
  noteMessage,
  noteMode,
  exportingAllNotes,
  onChangeNote,
  onChangeMode,
  onSave,
  onClear,
  onExportCurrent,
  onExportAll,
  onClose,
}: PhaseNotesDrawerProps) {
  return (
    <WorkspaceDialog title="My notes for this phase" onClose={onClose}>
      <div className="mb-3 mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-neutral-400">
          Private to your account. Supports Markdown and stays saved if you reset checkboxes.
        </p>
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#050507] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => onChangeMode("write")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              noteMode === "write" ? "bg-white text-black font-semibold" : "text-neutral-400 hover:text-white"
            }`}
          >
            Write
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("preview")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              noteMode === "preview" ? "bg-white text-black font-semibold" : "text-neutral-400 hover:text-white"
            }`}
          >
            Preview
          </button>
        </div>
      </div>

      {noteLoading ? (
        <p className="text-xs text-neutral-400">Loading note…</p>
      ) : noteMode === "preview" ? (
        <div className="min-h-36 max-h-64 overflow-y-auto rounded-lg border border-white/10 bg-[#050507] p-3">
          {note.trim() ? (
            <MarkdownContent className="text-sm">{note}</MarkdownContent>
          ) : (
            <p className="text-xs text-neutral-500 italic">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <textarea
          aria-label="Private phase notes"
          maxLength={10000}
          rows={6}
          value={note}
          onChange={(event) => onChangeNote(event.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#050507] p-3 text-sm text-neutral-200 outline-none focus:border-white/30"
          placeholder="Save key ideas, code snippets, or questions in Markdown…"
        />
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <p aria-live="polite" className="text-xs text-neutral-400">
            {noteMessage || `${note.length}/10,000 characters`}
          </p>
          {note !== savedNote && (
            <span className="text-[10px] font-medium text-amber-400">● Unsaved draft</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onExportAll()}
            disabled={exportingAllNotes}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-white/[0.06] hover:text-white disabled:opacity-40 cursor-pointer"
            title="Download saved notes across all phases as Markdown"
          >
            <Download className="h-3 w-3" />
            {exportingAllNotes ? "Exporting…" : "Export All (.md)"}
          </button>
          {note.trim() && (
            <button
              type="button"
              onClick={onExportCurrent}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-white/[0.06] hover:text-white cursor-pointer"
              title="Download this phase note as Markdown"
            >
              <Download className="h-3 w-3" />
              Export .md
            </button>
          )}
          {(note || savedNote) && (
            <button
              type="button"
              onClick={() => void onClear()}
              disabled={noteSaving || noteLoading}
              className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-950/30 disabled:opacity-30 cursor-pointer"
              title="Delete note"
            >
              <Trash2 className="h-3 w-3" />
              Clear note
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSave()}
            disabled={noteSaving || noteLoading || note === savedNote}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {noteSaving ? "Saving…" : "Save note"}
          </button>
        </div>
      </div>
    </WorkspaceDialog>
  );
}
