'use client';

import React from 'react';
import {Plus, SlidersHorizontal} from 'lucide-react';
import {ColumnDef} from '@/lib/spreadsheet/types';
import {columnIndexToLetter} from '@/lib/spreadsheet/formulaEngine';

interface ColumnHeaderBarProps {
  columns: ColumnDef[];
  rowCount: number;
  onEditColumn: (col: ColumnDef) => void;
  onAddColumn: () => void;
}

export function ColumnHeaderBar({
  columns,
  rowCount,
  onEditColumn,
  onAddColumn,
}: ColumnHeaderBarProps) {
  return (
    <div className="px-3 sm:px-5 pt-3 pb-2 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-950/60">
      {/* Unboxed quiet sheet metadata */}
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {rowCount} {rowCount === 1 ? 'row' : 'rows'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {columns.length} {columns.length === 1 ? 'column' : 'columns'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">Tap any cell to edit</span>
        </div>

        <button
          type="button"
          onClick={onAddColumn}
          className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Column</span>
        </button>
      </div>

      {/* Responsive non-scrolling column strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {columns.map((col, idx) => {
          const letter = columnIndexToLetter(idx);
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => onEditColumn(col)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 active:scale-[0.98] transition-all flex items-center gap-1.5 max-w-[180px]"
              title={`Edit column ${letter}: ${col.name}`}
            >
              <span className="font-mono font-semibold text-[11px] text-teal-700 dark:text-teal-400">
                {letter}
              </span>
              <span className="truncate font-medium">{col.name}</span>
              <SlidersHorizontal
                className="w-3 h-3 text-slate-400 shrink-0 ml-0.5"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
