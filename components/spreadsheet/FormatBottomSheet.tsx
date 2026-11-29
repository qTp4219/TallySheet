'use client';

import React, {useState} from 'react';
import {
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CellStyle,
  NumberFormat,
  TextAlign,
} from '@/lib/spreadsheet/types';
import {
  BG_COLOR_OPTIONS,
  TEXT_COLOR_OPTIONS,
} from '@/lib/spreadsheet/styleUtils';

export type FormatScope = 'cell' | 'row';

interface FormatBottomSheetProps {
  cellLabel: string;
  cellStyle: CellStyle;
  rowStyle: CellStyle;
  initialScope?: FormatScope;
  onClose: () => void;
  onUpdateStyle: (scope: FormatScope, patch: Partial<CellStyle>) => void;
  onResetStyle: (scope: FormatScope) => void;
}

const NUMBER_FORMATS: Array<{id: NumberFormat; label: string}> = [
  {id: 'auto', label: 'Auto'},
  {id: 'currency', label: '$ Currency'},
  {id: 'percent', label: '% Percent'},
  {id: 'decimal', label: '0.00'},
];

export function FormatBottomSheet({
  cellLabel,
  cellStyle,
  rowStyle,
  initialScope = 'cell',
  onClose,
  onUpdateStyle,
  onResetStyle,
}: FormatBottomSheetProps) {
  const [scope, setScope] = useState<FormatScope>(initialScope);

  const activeStyle = scope === 'row' ? rowStyle : {...rowStyle, ...cellStyle};

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Bottom Sheet */}
      <div
        role="dialog"
        aria-label="Formatting options"
        className="relative z-10 w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
      >
        {/* Drag handle */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1" />

        <div className="px-5 pt-3 pb-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Header + Scope Toggle */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Format {scope === 'row' ? 'Row' : `Cell ${cellLabel}`}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setScope('cell')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    scope === 'cell'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  This Cell
                </button>
                <button
                  type="button"
                  onClick={() => setScope('row')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    scope === 'row'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Entire Row
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close formatting"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Style + Alignment Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateStyle(scope, {bold: !activeStyle.bold})
                }
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                  activeStyle.bold
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                aria-label="Bold"
                aria-pressed={Boolean(activeStyle.bold)}
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateStyle(scope, {italic: !activeStyle.italic})
                }
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                  activeStyle.italic
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                aria-label="Italic"
                aria-pressed={Boolean(activeStyle.italic)}
              >
                <Italic className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(
                [
                  {align: 'left', icon: AlignLeft, label: 'Align left'},
                  {align: 'center', icon: AlignCenter, label: 'Align center'},
                  {align: 'right', icon: AlignRight, label: 'Align right'},
                ] as Array<{
                  align: TextAlign;
                  icon: React.ComponentType<{className?: string}>;
                  label: string;
                }>
              ).map(({align, icon: Icon, label}) => {
                const isActive = (activeStyle.align ?? 'left') === align;
                return (
                  <button
                    key={align}
                    type="button"
                    onClick={() => onUpdateStyle(scope, {align})}
                    className={`min-h-[40px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-label={label}
                    aria-pressed={isActive}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Text Color */}
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Text color
            </p>
            <div className="grid grid-cols-7 gap-2">
              {TEXT_COLOR_OPTIONS.map((opt) => {
                const isSelected =
                  (activeStyle.textColor ?? 'default') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateStyle(scope, {textColor: opt.id})}
                    className={`min-h-[44px] rounded-xl flex items-center justify-center border transition-all ${
                      isSelected
                        ? 'border-teal-600 dark:border-teal-400 ring-2 ring-teal-600/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                    aria-label={`Text color ${opt.label}`}
                    title={opt.label}
                  >
                    <span
                      className={`w-5 h-5 rounded-full ${opt.swatchClass}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Color */}
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Background fill
            </p>
            <div className="grid grid-cols-7 gap-2">
              {BG_COLOR_OPTIONS.map((opt) => {
                const isSelected = (activeStyle.bgColor ?? 'none') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateStyle(scope, {bgColor: opt.id})}
                    className={`min-h-[44px] rounded-xl flex items-center justify-center border transition-all ${
                      isSelected
                        ? 'border-teal-600 dark:border-teal-400 ring-2 ring-teal-600/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                    aria-label={`Background ${opt.label}`}
                    title={opt.label}
                  >
                    <span
                      className={`w-5 h-5 rounded-md ${opt.swatchClass}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Number Format */}
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Number format
            </p>
            <div className="grid grid-cols-4 gap-2">
              {NUMBER_FORMATS.map((nf) => {
                const isSelected =
                  (activeStyle.numberFormat ?? 'auto') === nf.id;
                return (
                  <button
                    key={nf.id}
                    type="button"
                    onClick={() => onUpdateStyle(scope, {numberFormat: nf.id})}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {nf.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Reset + Done */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onResetStyle(scope)}
              className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear formatting</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
