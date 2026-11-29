'use client';

import React, {useState, useRef, useEffect} from 'react';
import {FunctionSquare, ArrowRight, Sparkles} from 'lucide-react';
import {
  ColumnDef,
  EvaluatedCell,
  FormulaSuggestion,
  SelectedCellTarget,
} from '@/lib/spreadsheet/types';
import {
  columnIndexToLetter,
  getNumericColumns,
} from '@/lib/spreadsheet/formulaEngine';
import {SpreadsheetDoc} from '@/lib/spreadsheet/types';

interface LastFormulaRowProps {
  doc: SpreadsheetDoc;
  evaluated: Record<string, EvaluatedCell>;
  suggestions: FormulaSuggestion[];
  selectedTarget: SelectedCellTarget | null;
  autoFocusTarget: SelectedCellTarget | null;
  activeSuggestionColId: string | undefined;
  onChangeSuggestionColumn: (colId: string) => void;
  onClearAutoFocus: () => void;
  onSelectCell: (rowId: string, colId: string) => void;
  onCommitNewRowFromLast: (draftCells: Record<string, string>, focusNext: boolean) => void;
  onApplySuggestion: (suggestion: FormulaSuggestion) => void;
  onOpenFormulaBuilderForLastRow: (colId: string, currentDraft: string) => void;
}

export function LastFormulaRow({
  doc,
  evaluated,
  suggestions,
  selectedTarget,
  autoFocusTarget,
  activeSuggestionColId,
  onChangeSuggestionColumn,
  onClearAutoFocus,
  onSelectCell,
  onCommitNewRowFromLast,
  onApplySuggestion,
  onOpenFormulaBuilderForLastRow,
}: LastFormulaRowProps) {
  const [draftCells, setDraftCells] = useState<Record<string, string>>({});
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const nextRowNumber = doc.rows.length + 1;
  const numericCols = getNumericColumns(doc, evaluated);
  const currentSuggestionColId =
    activeSuggestionColId &&
    numericCols.some((c) => c.column.id === activeSuggestionColId)
      ? activeSuggestionColId
      : numericCols[numericCols.length - 1]?.column.id;

  // Auto-focus dedicated last row when requested
  useEffect(() => {
    if (autoFocusTarget && autoFocusTarget.rowId === '__last__') {
      const colId = autoFocusTarget.columnId;
      requestAnimationFrame(() => {
        const el = inputRefs.current[colId];
        if (el) {
          el.focus();
          el.scrollIntoView({behavior: 'smooth', block: 'nearest'});
        }
        onClearAutoFocus();
      });
    }
  }, [autoFocusTarget, onClearAutoFocus]);

  const hasDraftContent = Object.values(draftCells).some(
    (v) => v.trim() !== ''
  );

  const handleCommitDraft = (focusNext = true) => {
    if (!hasDraftContent) return;
    onCommitNewRowFromLast(draftCells, focusNext);
    setDraftCells({});
  };

  const columns = doc.columns;
  const gridLayoutClass =
    columns.length === 1
      ? 'grid-cols-1'
      : columns.length === 2
        ? 'grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]'
        : 'grid-cols-2';

  return (
    <section
      aria-label="New entry and formula suggestions row"
      className="bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800"
    >
      {/* Direct Input Row (always stays at the bottom) */}
      <div className="flex items-stretch">
        <div className="w-11 shrink-0 flex flex-col items-center justify-center py-3 border-r border-slate-200/70 dark:border-slate-800 bg-teal-50/60 dark:bg-teal-950/30 select-none">
          <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
            {String(nextRowNumber).padStart(2, '0')}
          </span>
          <span className="text-[9px] font-medium text-teal-600/80 dark:text-teal-400/80 uppercase tracking-tight mt-0.5">
            Next
          </span>
        </div>

        <div
          className={`flex-1 min-w-0 grid ${gridLayoutClass} divide-x divide-slate-200/70 dark:divide-slate-800`}
        >
          {columns.map((col: ColumnDef, idx: number) => {
            const val = draftCells[col.id] ?? '';
            const isSelected =
              selectedTarget?.rowId === '__last__' &&
              selectedTarget?.columnId === col.id;
            const colLetter = columnIndexToLetter(idx);

            return (
              <div
                key={col.id}
                className={`min-h-[52px] px-3 py-2 flex flex-col justify-center bg-white/80 dark:bg-slate-900/70 transition-colors ${
                  isSelected
                    ? 'ring-2 ring-inset ring-teal-600 dark:ring-teal-400 z-10'
                    : ''
                } ${
                  columns.length >= 3
                    ? 'border-b border-slate-200/60 dark:border-slate-800/60'
                    : ''
                }`}
              >
                {columns.length >= 3 && (
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 mb-0.5 truncate">
                    <span className="font-mono">{colLetter}</span> · {col.name}
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  <input
                    ref={(el) => {
                      inputRefs.current[col.id] = el;
                    }}
                    type="text"
                    inputMode={
                      col.type === 'number' && !val.startsWith('=')
                        ? 'decimal'
                        : 'text'
                    }
                    value={val}
                    onFocus={() => onSelectCell('__last__', col.id)}
                    onChange={(e) =>
                      setDraftCells((prev) => ({
                        ...prev,
                        [col.id]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (hasDraftContent) {
                          handleCommitDraft(true);
                        }
                      }
                    }}
                    placeholder={
                      idx === 0 ? `Add ${col.name}...` : `${col.name} or =fx`
                    }
                    className={`w-full bg-transparent text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none ${
                      val.startsWith('=') ? 'font-mono text-teal-700 dark:text-teal-300' : ''
                    } ${col.type === 'number' ? 'sm:text-right font-mono tabular-nums' : ''}`}
                    aria-label={`Next row ${col.name}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFormulaBuilderForLastRow(col.id, val)
                    }
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60 shrink-0 transition-colors"
                    aria-label={`Insert formula into ${col.name}`}
                    title="Build formula"
                  >
                    <FunctionSquare className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Commit Draft Row Button */}
        <div className="shrink-0 flex items-center border-l border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={() => handleCommitDraft(true)}
            disabled={!hasDraftContent}
            className={`min-h-[52px] min-w-[44px] flex items-center justify-center transition-colors ${
              hasDraftContent
                ? 'text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50'
                : 'text-slate-300 dark:text-slate-700 cursor-default'
            }`}
            aria-label="Save row and continue"
            title="Add entry"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Contextual Formula Suggestions Strip */}
      <div className="px-3 sm:px-5 py-3 border-t border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 min-w-0">
            <Sparkles
              className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate font-medium">
              {suggestions.length > 0
                ? `Quick formulas for ${suggestions[0].columnName} (${suggestions[0].columnLetter})`
                : 'Enter numbers above to unlock 1-tap SUM, AVG, MIN & MAX'}
            </span>
          </div>

          {numericCols.length > 1 && (
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg shrink-0">
              {numericCols.map((nc) => (
                <button
                  key={nc.column.id}
                  type="button"
                  onClick={() => onChangeSuggestionColumn(nc.column.id)}
                  className={`px-2 py-1 text-[11px] font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                    currentSuggestionColId === nc.column.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {nc.letter}
                </button>
              ))}
            </div>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onApplySuggestion(s)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 dark:hover:border-teal-500 active:scale-[0.98] transition-all flex items-center justify-between sm:justify-start gap-2.5 text-left"
                title={s.formula}
              >
                <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                  {s.label}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                  {s.previewValue}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
