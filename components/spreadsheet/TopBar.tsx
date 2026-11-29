'use client';

import React, {useState, useRef, useEffect} from 'react';
import {
  Menu,
  Search,
  Download,
  Undo2,
  Sun,
  Moon,
  X,
} from 'lucide-react';

interface TopBarProps {
  sheetTitle: string;
  onRenameSheet: (nextTitle: string) => void;
  onOpenSheetsDrawer: () => void;
  onExportCsv: () => void;
  canUndo: boolean;
  onUndo: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function TopBar({
  sheetTitle,
  onRenameSheet,
  onOpenSheetsDrawer,
  onExportCsv,
  canUndo,
  onUndo,
  searchQuery,
  onSearchChange,
  isDark,
  onToggleTheme,
}: TopBarProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(sheetTitle);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== sheetTitle) {
      onRenameSheet(trimmed);
    }
    setIsEditingTitle(false);
  };

  if (isSearchOpen) {
    return (
      <header className="sticky top-0 z-30 h-[52px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        <input
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter rows by text or value..."
          className="flex-1 bg-transparent text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[44px]"
          aria-label="Filter rows"
        />
        <button
          type="button"
          onClick={() => {
            onSearchChange('');
            setIsSearchOpen(false);
          }}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Close search"
        >
          <X className="w-5 h-5" />
        </button>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 h-[52px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-2 sm:px-6 flex items-center justify-between gap-2 sm:gap-8">
      {/* Zone 1: Navigation trigger + Single-line Sheet Title */}
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={onOpenSheetsDrawer}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          aria-label="Open sheets menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {isEditingTitle ? (
          <input
            ref={titleInputRef}
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setIsEditingTitle(false);
              }
            }}
            className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-teal-600 focus:outline-none w-44 sm:w-64"
            aria-label="Sheet name"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftTitle(sheetTitle);
              setIsEditingTitle(true);
            }}
            className="min-h-[44px] px-2 flex items-center text-left rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors min-w-0"
            title="Tap to rename sheet"
          >
            <span className="font-display font-semibold text-base tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {sheetTitle}
            </span>
          </button>
        )}
      </div>

      {/* Zone 2 & 3: Utility actions + Primary CSV action */}
      <div className="flex items-center gap-1 shrink-0">
        {canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Undo last action"
            title="Undo"
          >
            <Undo2 className="w-[18px] h-[18px]" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsSearchOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Search rows"
          title="Filter rows"
        >
          <Search className="w-[18px] h-[18px]" />
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Light theme' : 'Dark theme'}
        >
          {isDark ? (
            <Sun className="w-[18px] h-[18px]" />
          ) : (
            <Moon className="w-[18px] h-[18px]" />
          )}
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          className="ml-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-800 dark:hover:bg-slate-200 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>CSV</span>
        </button>
      </div>
    </header>
  );
}
