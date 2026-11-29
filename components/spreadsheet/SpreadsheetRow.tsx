'use client';

import React, {useRef, useEffect, useState} from 'react';
import {
  MoreHorizontal,
  FunctionSquare,
  AlertCircle,
  Plus,
  Copy,
  Trash2,
  Palette,
} from 'lucide-react';
import {
  ColumnDef,
  EvaluatedCell,
  RowData,
  SelectedCellTarget,
} from '@/lib/spreadsheet/types';
import {
  columnIndexToLetter,
  getCellRef,
  isFormulaString,
} from '@/lib/spreadsheet/formulaEngine';
import {
  getAlignClass,
  getBgColorClass,
  getTextColorClass,
  mergeCellStyles,
} from '@/lib/spreadsheet/styleUtils';

interface SpreadsheetRowProps {
  row: RowData;
  rowIndex: number;
  columns: ColumnDef[];
  evaluated: Record<string, EvaluatedCell>;
  selectedTarget: SelectedCellTarget | null;
  editingTarget: SelectedCellTarget | null;
  isFormulaPickingMode: boolean;
  onStartEdit: (rowId: string, colId: string) => void;
  onEndEdit: () => void;
  onUpdateCellRaw: (rowId: string, colId: string, raw: string) => void;
  onPickCellRef: (ref: string) => void;
  onOpenFormulaEditor: (rowId: string, colId: string) => void;
  onOpenFormatSheet: (rowId: string, colId: string) => void;
  onInsertRowBelow: (rowIndex: number) => void;
  onDuplicateRow: (rowIndex: number) => void;
  onDeleteRow: (rowIndex: number) => void;
  onAdvanceToNextRow: (rowIndex: number, colId: string) => void;
}

export function SpreadsheetRow({
  row,
  rowIndex,
  columns,
  evaluated,
  selectedTarget,
  editingTarget,
  isFormulaPickingMode,
  onStartEdit,
  onEndEdit,
  onUpdateCellRaw,
  onPickCellRef,
  onOpenFormulaEditor,
  onOpenFormatSheet,
  onInsertRowBelow,
  onDuplicateRow,
  onDeleteRow,
  onAdvanceToNextRow,
}: SpreadsheetRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const editingColId =
    editingTarget?.rowId === row.id ? editingTarget.columnId : null;

  // Focus input purely via DOM ref when editingColId becomes active (no setState in effect)
  useEffect(() => {
    if (!editingColId) return;
    requestAnimationFrame(() => {
      const el = inputRefs.current[editingColId];
      if (el) {
        el.focus();
        el.scrollIntoView({behavior: 'smooth', block: 'nearest'});
      }
    });
  }, [editingColId]);

  const handleCellTap = (colId: string) => {
    if (isFormulaPickingMode) {
      const colIdx = columns.findIndex((c) => c.id === colId);
      if (colIdx !== -1) {
        onPickCellRef(getCellRef(colIdx, rowIndex));
      }
      return;
    }
    onStartEdit(row.id, colId);
  };

  const commitValue = (colId: string, value: string, advanceNext = false) => {
    const existingRaw = row.cells[colId]?.raw ?? '';
    if (value !== existingRaw) {
      onUpdateCellRaw(row.id, colId, value);
    }
    if (advanceNext) {
      onAdvanceToNextRow(rowIndex, colId);
    } else {
      onEndEdit();
    }
  };

  const rowHasFormula = columns.some((c) =>
    isFormulaString(row.cells[c.id]?.raw ?? '')
  );
  const rowBgClass = getBgColorClass(row.rowStyle?.bgColor);
  const isRowSelected = selectedTarget?.rowId === row.id;

  const gridLayoutClass =
    columns.length === 1
      ? 'grid-cols-1'
      : columns.length === 2
        ? 'grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]'
        : 'grid-cols-2';

  return (
    <div
      className={`relative border-b border-slate-200 dark:border-slate-800 transition-colors ${
        rowBgClass || 'bg-white dark:bg-slate-900'
      } ${
        isRowSelected
          ? 'ring-1 ring-inset ring-teal-600/40 dark:ring-teal-400/40'
          : ''
      }`}
    >
      <div className="flex items-stretch">
        {/* Left Row Number Gutter */}
        <div className="w-11 shrink-0 flex flex-col items-center justify-center py-2.5 border-r border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60 select-none">
          <span className="font-mono text-xs font-medium text-slate-400 dark:text-slate-500 tabular-nums">
            {String(rowIndex + 1).padStart(2, '0')}
          </span>
          {rowHasFormula && (
            <span
              className="mt-0.5 font-mono text-[10px] font-semibold text-teal-700 dark:text-teal-400"
              title="Row contains formula"
            >
              fx
            </span>
          )}
        </div>

        {/* Cells Container */}
        <div
          className={`flex-1 min-w-0 grid ${gridLayoutClass} divide-x divide-slate-100 dark:divide-slate-800/80`}
        >
          {columns.map((col, colIdx) => {
            const cell = row.cells[col.id];
            const ev = evaluated[`${row.id}:${col.id}`];
            const isEditing = editingColId === col.id;
            const isSelected =
              selectedTarget?.rowId === row.id &&
              selectedTarget?.columnId === col.id;
            const mergedStyle = mergeCellStyles(row.rowStyle, cell?.style);
            const cellBgClass = cell?.style?.bgColor
              ? getBgColorClass(cell.style.bgColor)
              : '';
            const textColorClass = getTextColorClass(mergedStyle.textColor);
            const alignClass = getAlignClass(mergedStyle.align);
            const isFormula = ev?.isFormula ?? false;
            const hasError = Boolean(ev?.error);
            const cellRef = getCellRef(colIdx, rowIndex);
            const colLetter = columnIndexToLetter(colIdx);
            const rawVal = cell?.raw ?? '';

            return (
              <div
                key={col.id}
                onClick={() => {
                  if (!isEditing) handleCellTap(col.id);
                }}
                className={`relative min-h-[50px] px-3 py-2 flex flex-col justify-center cursor-text transition-colors ${cellBgClass} ${
                  isFormula && !cellBgClass
                    ? 'bg-teal-50/45 dark:bg-teal-950/20'
                    : ''
                } ${
                  isSelected
                    ? 'ring-2 ring-inset ring-teal-600 dark:ring-teal-400 z-10'
                    : ''
                } ${
                  isFormulaPickingMode
                    ? 'hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer'
                    : ''
                } ${
                  columns.length >= 3
                    ? 'border-b border-slate-100 dark:border-slate-800/60'
                    : ''
                }`}
              >
                {columns.length >= 3 && (
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      <span className="font-mono">{colLetter}</span> · {col.name}
                    </span>
                    {isFormula && (
                      <span className="font-mono text-[10px] text-teal-700 dark:text-teal-400 shrink-0">
                        fx
                      </span>
                    )}
                  </div>
                )}

                {isEditing ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      key={`${row.id}:${col.id}:${rawVal}`}
                      ref={(el) => {
                        inputRefs.current[col.id] = el;
                      }}
                      type="text"
                      inputMode={
                        col.type === 'number' && !rawVal.startsWith('=')
                          ? 'decimal'
                          : 'text'
                      }
                      defaultValue={rawVal}
                      onBlur={(e) =>
                        commitValue(col.id, e.currentTarget.value, false)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitValue(col.id, e.currentTarget.value, true);
                        } else if (e.key === 'Escape') {
                          e.currentTarget.value = rawVal;
                          onEndEdit();
                        }
                      }}
                      placeholder={
                        columns.length <= 2 ? col.name : `Enter ${col.name}...`
                      }
                      className={`w-full bg-transparent text-base sm:text-sm focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 ${
                        rawVal.startsWith('=') || ev?.numericValue !== null
                          ? 'font-mono tabular-nums'
                          : ''
                      } ${mergedStyle.bold ? 'font-bold' : 'font-normal'} ${
                        mergedStyle.italic ? 'italic' : ''
                      } ${alignClass} ${textColorClass}`}
                      aria-label={`Row ${rowIndex + 1} ${col.name} (${cellRef})`}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const currentVal =
                          inputRefs.current[col.id]?.value ?? rawVal;
                        if (currentVal !== rawVal) {
                          onUpdateCellRaw(row.id, col.id, currentVal);
                        }
                        onEndEdit();
                        onOpenFormulaEditor(row.id, col.id);
                      }}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 shrink-0"
                      aria-label="Open formula builder"
                      title="Insert formula"
                    >
                      <FunctionSquare className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <div
                      className={`w-full truncate text-[15px] sm:text-sm leading-snug ${
                        ev?.numericValue !== null || isFormula
                          ? 'font-mono tabular-nums'
                          : ''
                      } ${mergedStyle.bold ? 'font-semibold' : 'font-normal'} ${
                        mergedStyle.italic ? 'italic' : ''
                      } ${alignClass} ${
                        hasError
                          ? 'text-rose-600 dark:text-rose-400 font-mono text-xs'
                          : ev?.displayValue
                            ? textColorClass
                            : 'text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      {hasError ? (
                        <span className="inline-flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{ev?.displayValue}</span>
                        </span>
                      ) : ev?.displayValue ? (
                        ev.displayValue
                      ) : (
                        <span className="font-sans font-normal text-sm">
                          {col.name}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {isSelected && isFormula && !isEditing && (
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] font-mono text-teal-700 dark:text-teal-400 truncate">
                    <span className="truncate">{rawVal}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenFormulaEditor(row.id, col.id);
                      }}
                      className="underline shrink-0"
                    >
                      Edit fx
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Row Action Trigger */}
        <div className="shrink-0 flex items-center border-l border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            className="min-h-[48px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
            aria-label={`Row ${rowIndex + 1} actions`}
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact inline Row Action Bar */}
      {menuOpen && (
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenFormatSheet(row.id, columns[0]?.id ?? '');
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Format Row</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onInsertRowBelow(rowIndex);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Insert Below</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onDuplicateRow(rowIndex);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onDeleteRow(rowIndex);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5 whitespace-nowrap ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );
}
