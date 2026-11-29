import {BgColorId, CellStyle, TextAlign, TextColorId} from './types';

export const TEXT_COLOR_OPTIONS: Array<{
  id: TextColorId;
  label: string;
  className: string;
  swatchClass: string;
}> = [
  {
    id: 'default',
    label: 'Default',
    className: 'text-slate-900 dark:text-slate-100',
    swatchClass: 'bg-slate-900 dark:bg-slate-100',
  },
  {
    id: 'muted',
    label: 'Muted',
    className: 'text-slate-500 dark:text-slate-400',
    swatchClass: 'bg-slate-500',
  },
  {
    id: 'teal',
    label: 'Emerald',
    className: 'text-teal-700 dark:text-teal-300',
    swatchClass: 'bg-teal-600',
  },
  {
    id: 'blue',
    label: 'Blue',
    className: 'text-blue-700 dark:text-blue-300',
    swatchClass: 'bg-blue-600',
  },
  {
    id: 'amber',
    label: 'Amber',
    className: 'text-amber-700 dark:text-amber-300',
    swatchClass: 'bg-amber-600',
  },
  {
    id: 'rose',
    label: 'Crimson',
    className: 'text-rose-700 dark:text-rose-300',
    swatchClass: 'bg-rose-600',
  },
  {
    id: 'violet',
    label: 'Violet',
    className: 'text-violet-700 dark:text-violet-300',
    swatchClass: 'bg-violet-600',
  },
];

export const BG_COLOR_OPTIONS: Array<{
  id: BgColorId;
  label: string;
  className: string;
  swatchClass: string;
}> = [
  {
    id: 'none',
    label: 'None',
    className: '',
    swatchClass: 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700',
  },
  {
    id: 'slate',
    label: 'Slate',
    className: 'bg-slate-100/90 dark:bg-slate-800/70',
    swatchClass: 'bg-slate-200 dark:bg-slate-700',
  },
  {
    id: 'teal',
    label: 'Mint',
    className: 'bg-teal-50/90 dark:bg-teal-950/50',
    swatchClass: 'bg-teal-200 dark:bg-teal-800',
  },
  {
    id: 'sky',
    label: 'Sky',
    className: 'bg-sky-50/90 dark:bg-sky-950/50',
    swatchClass: 'bg-sky-200 dark:bg-sky-800',
  },
  {
    id: 'amber',
    label: 'Warm',
    className: 'bg-amber-50/90 dark:bg-amber-950/45',
    swatchClass: 'bg-amber-200 dark:bg-amber-800',
  },
  {
    id: 'rose',
    label: 'Rose',
    className: 'bg-rose-50/90 dark:bg-rose-950/45',
    swatchClass: 'bg-rose-200 dark:bg-rose-800',
  },
  {
    id: 'violet',
    label: 'Lavender',
    className: 'bg-violet-50/90 dark:bg-violet-950/45',
    swatchClass: 'bg-violet-200 dark:bg-violet-800',
  },
];

export function mergeCellStyles(
  rowStyle?: CellStyle,
  cellStyle?: CellStyle
): CellStyle {
  return {
    bold: cellStyle?.bold ?? rowStyle?.bold ?? false,
    italic: cellStyle?.italic ?? rowStyle?.italic ?? false,
    align: cellStyle?.align ?? rowStyle?.align ?? 'left',
    textColor: cellStyle?.textColor ?? rowStyle?.textColor ?? 'default',
    bgColor: cellStyle?.bgColor ?? rowStyle?.bgColor ?? 'none',
    numberFormat: cellStyle?.numberFormat ?? rowStyle?.numberFormat ?? 'auto',
  };
}

export function getTextColorClass(id?: TextColorId): string {
  return (
    TEXT_COLOR_OPTIONS.find((opt) => opt.id === id)?.className ??
    TEXT_COLOR_OPTIONS[0].className
  );
}

export function getBgColorClass(id?: BgColorId): string {
  return BG_COLOR_OPTIONS.find((opt) => opt.id === id)?.className ?? '';
}

export function getAlignClass(align?: TextAlign): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}
