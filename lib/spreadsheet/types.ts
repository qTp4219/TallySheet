export type TextAlign = 'left' | 'center' | 'right';

export type NumberFormat = 'auto' | 'currency' | 'percent' | 'decimal';

export type TextColorId =
  | 'default'
  | 'muted'
  | 'teal'
  | 'blue'
  | 'amber'
  | 'rose'
  | 'violet';

export type BgColorId =
  | 'none'
  | 'slate'
  | 'teal'
  | 'sky'
  | 'amber'
  | 'rose'
  | 'violet';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: TextAlign;
  textColor?: TextColorId;
  bgColor?: BgColorId;
  numberFormat?: NumberFormat;
}

export interface CellData {
  raw: string;
  style?: CellStyle;
}

export interface ColumnDef {
  id: string;
  name: string;
  type?: 'text' | 'number';
}

export interface RowData {
  id: string;
  cells: Record<string, CellData>; // keyed by ColumnDef.id
  rowStyle?: CellStyle;
}

export interface SpreadsheetDoc {
  id: string;
  title: string;
  updatedAt: number;
  columns: ColumnDef[];
  rows: RowData[];
}

export type FormulaFunctionName =
  | 'SUM'
  | 'AVERAGE'
  | 'MIN'
  | 'MAX'
  | 'COUNT'
  | 'MEDIAN'
  | 'PRODUCT';

export interface EvaluatedCell {
  isFormula: boolean;
  raw: string;
  numericValue: number | null;
  displayValue: string;
  error: string | null;
}

export interface FormulaSuggestion {
  id: string;
  fn: FormulaFunctionName;
  label: string;
  suggestedRowLabel: string;
  formula: string;
  columnId: string;
  columnLetter: string;
  columnName: string;
  previewValue: string;
  numericPreview: number;
  hint: string;
}

export interface SelectedCellTarget {
  rowId: string; // '__last__' for the dedicated last row
  columnId: string;
}
