'use client';

import React, {useRef, useState} from 'react';
import {Plus, FileSpreadsheet, Trash2, Upload, X} from 'lucide-react';
import {SpreadsheetDoc} from '@/lib/spreadsheet/types';

interface SheetsDrawerProps {
  isOpenMobile: boolean;
  sheets: SpreadsheetDoc[];
  activeSheetId: string;
  onCloseMobile: () => void;
  onSelectSheet: (id: string) => void;
  onCreateSheet: () => void;
  onDeleteSheet: (id: string) => void;
  onImportCsv: (file: File) => void;
}

export function SheetsDrawer({
  isOpenMobile,
  sheets,
  activeSheetId,
  onCloseMobile,
  onSelectSheet,
  onCreateSheet,
  onDeleteSheet,
  onImportCsv,
}: SheetsDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const listContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 h-[52px] flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          TallySheet
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            onCreateSheet();
            onCloseMobile();
          }}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Blank Sheet</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportCsv(file);
              onCloseMobile();
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>Import CSV</span>
        </button>
      </div>

      <div className="px-4 pt-2 pb-1">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Your sheets
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
        {sheets.map((sheet) => {
          const isActive = sheet.id === activeSheetId;
          const isConfirming = confirmDeleteId === sheet.id;
          return (
            <div
              key={sheet.id}
              className={`group flex items-center gap-1 rounded-xl transition-colors ${
                isActive
                  ? 'bg-slate-100 dark:bg-slate-800/90'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectSheet(sheet.id);
                  setConfirmDeleteId(null);
                  onCloseMobile();
                }}
                className="flex-1 min-h-[46px] px-3 py-2 flex items-center gap-2.5 text-left min-w-0"
              >
                <FileSpreadsheet
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-sm truncate ${
                      isActive
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'font-medium text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sheet.title}
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {sheet.rows.length} rows · {sheet.columns.length} cols
                  </div>
                </div>
              </button>

              {sheets.length > 1 && (
                <div className="pr-1.5 shrink-0">
                  {isConfirming ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteSheet(sheet.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[34px] px-2 rounded-lg bg-rose-600 text-white text-[11px] font-medium"
                    >
                      Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(sheet.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
                      aria-label={`Delete ${sheet.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 h-screen sticky top-0">
        {listContent}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-950 h-full shadow-2xl border-r border-slate-200 dark:border-slate-800">
            {listContent}
          </aside>
        </div>
      )}
    </>
  );
}
