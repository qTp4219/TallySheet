'use client';

import React, {useMemo} from 'react';
import {X, Check, MousePointerClick, Delete} from 'lucide-react';
import {
  FormulaFunctionName,
  SpreadsheetDoc,
} from '@/lib/spreadsheet/types';
import {
  columnIndexToLetter,
  evaluateSheet,
  getNumericColumns,
} from '@/lib/spreadsheet/formulaEngine';

interface FormulaEditorSheetProps {
  doc: SpreadsheetDoc;
  targetRowId: string; // row.id or '__last__'
  targetColumnId: string;
  formula: string;
  onChangeFormula: (next: string) => void;
  onClose: () => void;
  onApply: (formula: string) => void;
}

const FUNCTIONS: Array<{fn: FormulaFunctionName; desc: string}> = [
  {fn: 'SUM', desc: 'Add values'},
  {fn: 'AVERAGE', desc: 'Mean value'},
  {fn: 'MIN', desc: 'Smallest'},
  {fn: 'MAX', desc: 'Largest'},
  {fn: 'COUNT', desc: 'Count numbers'},
  {fn: 'MEDIAN', desc: 'Middle value'},
  {fn: 'PRODUCT', desc: 'Multiply'},
];

const OPERATORS = ['+', '-', '*', '/', '(', ')'];

export function FormulaEditorSheet({
  doc,
  targetRowId,
  targetColumnId,
  formula,
  onChangeFormula,
  onClose,
  onApply,
}: FormulaEditorSheetProps) {
  const targetRowIdx =
    targetRowId === '__last__'
      ? doc.rows.length
      : doc.rows.findIndex((r) => r.id === targetRowId);
  const targetColIdx = doc.columns.findIndex((c) => c.id === targetColumnId);
  const targetColLetter =
    targetColIdx >= 0 ? columnIndexToLetter(targetColIdx) : 'A';
  const targetCellLabel = `${targetColLetter}${Math.max(1, targetRowIdx + 1)}`;

  // Live preview evaluation
  const preview = useMemo(() => {
    const normalized = formula.trim().startsWith('=')
      ? formula.trim()
      : `=${formula.trim()}`;

    if (normalized === '=') return {display: '—', error: null as string | null};

    if (targetRowId === '__last__') {
      const evMap = evaluateSheet(doc, {
        cells: {[targetColumnId]: {raw: normalized}},
      });
      const ev = evMap[`__last__:${targetColumnId}`];
      return {display: ev?.displayValue ?? '—', error: ev?.error ?? null};
    }

    const previewDoc: SpreadsheetDoc = {
      ...doc,
      rows: doc.rows.map((r) =>
        r.id === targetRowId
          ? {
              ...r,
              cells: {
                ...r.cells,
                [targetColumnId]: {
                  ...r.cells[targetColumnId],
                  raw: normalized,
                },
              },
            }
          : r
      ),
    };
    const evMap = evaluateSheet(previewDoc);
    const ev = evMap[`${targetRowId}:${targetColumnId}`];
    return {display: ev?.displayValue ?? '—', error: ev?.error ?? null};
  }, [formula, doc, targetRowId, targetColumnId]);

  // Quick range options based on current row & columns
  const quickRanges = useMemo(() => {
    const ranges: Array<{label: string; value: string}> = [];
    const maxAbove = Math.max(0, targetRowIdx);

    if (maxAbove >= 1 && targetColIdx >= 0) {
      ranges.push({
        label: `Above (${targetColLetter}1:${targetColLetter}${maxAbove})`,
        value: `${targetColLetter}1:${targetColLetter}${maxAbove}`,
      });
    }

    const evalMap = evaluateSheet(doc);
    const numCols = getNumericColumns(doc, evalMap);
    numCols.forEach((nc) => {
      if (nc.column.id !== targetColumnId && doc.rows.length > 0) {
        const lastIdx =
          targetRowId === '__last__' ? doc.rows.length : Math.max(1, targetRowIdx);
        ranges.push({
          label: `${nc.column.name} (${nc.letter}1:${nc.letter}${lastIdx})`,
          value: `${nc.letter}1:${nc.letter}${lastIdx}`,
        });
      }
    });

    if (targetRowIdx >= 0 && doc.columns.length >= 2) {
      doc.columns.forEach((c, cIdx) => {
        if (c.id !== targetColumnId) {
          const ref = `${columnIndexToLetter(cIdx)}${targetRowIdx + 1}`;
          ranges.push({
            label: `${c.name} (${ref})`,
            value: ref,
          });
        }
      });
    }

    return ranges.slice(0, 5);
  }, [doc, targetRowIdx, targetColIdx, targetColLetter, targetColumnId, targetRowId]);

  const handleSelectFunction = (fn: FormulaFunctionName) => {
    const trimmed = formula.trim();
    const defaultRange =
      targetRowIdx >= 1
        ? `${targetColLetter}1:${targetColLetter}${targetRowIdx}`
        : `${targetColLetter}1`;

    const existingFnMatch = /^=([A-Z]+)\((.*)\)$/.exec(trimmed);
    if (trimmed === '' || trimmed === '=') {
      onChangeFormula(`=${fn}(${defaultRange})`);
    } else if (existingFnMatch) {
      const inner = existingFnMatch[2] || defaultRange;
      onChangeFormula(`=${fn}(${inner})`);
    } else {
      onChangeFormula(`${trimmed}${fn}()`);
    }
  };

  const handleInsertToken = (token: string) => {
    const t = formula.trim() || '=';
    if (t.endsWith('()')) {
      onChangeFormula(`${t.slice(0, -1)}${token})`);
    } else {
      onChangeFormula(`${t}${token}`);
    }
  };

  const handleBackspace = () => {
    onChangeFormula(formula.length > 1 ? formula.slice(0, -1) : '=');
  };

  return (
    <div
      className="fixed bottom-0 left-0 right-0 lg:left-64 z-40 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl rounded-t-2xl pb-safe"
      role="dialog"
      aria-label="Formula Builder"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-5 pt-3 pb-3 space-y-2.5">
        {/* Header + Live Preview */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-300">
              {targetCellLabel}
            </span>
            <span className="text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
              <MousePointerClick className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>Tap cells above to insert</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                preview.error
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              = {preview.display}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Cancel formula"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Formula Input Bar */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-1.5 border border-slate-200 dark:border-slate-700">
          <input
            type="text"
            value={formula}
            onChange={(e) => onChangeFormula(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onApply(formula.trim() === '=' ? '' : formula.trim());
              }
            }}
            placeholder="=SUM(B1:B4)"
            className="flex-1 bg-transparent font-mono text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none min-h-[38px]"
            aria-label="Formula expression"
          />
          <button
            type="button"
            onClick={handleBackspace}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            aria-label="Backspace"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        {/* Function Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {FUNCTIONS.map(({fn}) => {
            const isActive = formula.toUpperCase().startsWith(`=${fn}(`);
            return (
              <button
                key={fn}
                type="button"
                onClick={() => handleSelectFunction(fn)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {fn}
              </button>
            );
          })}
        </div>

        {/* Quick Ranges + Operators + Apply */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {quickRanges.map((qr) => (
              <button
                key={qr.value}
                type="button"
                onClick={() => handleInsertToken(qr.value)}
                className="min-h-[38px] px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70 text-xs font-mono whitespace-nowrap shrink-0"
              >
                {qr.label}
              </button>
            ))}
            {OPERATORS.map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => handleInsertToken(op)}
                className="min-h-[38px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-sm font-semibold text-slate-700 dark:text-slate-200 shrink-0"
              >
                {op}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onApply(formula.trim() === '=' ? '' : formula.trim())}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition-all"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Apply</span>
          </button>
        </div>
      </div>
    </div>
  );
}
