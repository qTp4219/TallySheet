import {
  ColumnDef,
  EvaluatedCell,
  FormulaFunctionName,
  FormulaSuggestion,
  NumberFormat,
  RowData,
  SpreadsheetDoc,
} from './types';

export function columnIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColumnIndex(letters: string): number {
  const upper = letters.toUpperCase();
  let result = 0;
  for (let i = 0; i < upper.length; i++) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function getCellRef(colIndex: number, rowIndex: number): string {
  return `${columnIndexToLetter(colIndex)}${rowIndex + 1}`;
}

export function parseNumericString(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Strip common currency symbols, commas, spaces, and handle trailing %
  const isPercent = trimmed.endsWith('%');
  const cleaned = trimmed
    .replace(/[$€£¥,\s]/g, '')
    .replace(/%$/, '');
  if (!cleaned || isNaN(Number(cleaned))) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return isPercent ? num / 100 : num;
}

export function formatNumericValue(
  value: number,
  format: NumberFormat = 'auto',
  rawInput?: string
): string {
  if (!Number.isFinite(value)) return '#NUM!';

  let effectiveFormat = format;
  if (effectiveFormat === 'auto' && rawInput) {
    const t = rawInput.trim();
    if (t.startsWith('$')) effectiveFormat = 'currency';
    else if (t.endsWith('%')) effectiveFormat = 'percent';
  }

  switch (effectiveFormat) {
    case 'currency':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    case 'percent':
      return new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(value);
    case 'decimal':
      return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    case 'auto':
    default: {
      const rounded = Math.round(value * 1e8) / 1e8;
      if (Number.isInteger(rounded)) {
        return new Intl.NumberFormat('en-US').format(rounded);
      }
      return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 4,
      }).format(rounded);
    }
  }
}

export function isFormulaString(raw: string): boolean {
  return raw.trim().startsWith('=');
}

type Token =
  | {type: 'number'; value: number}
  | {type: 'string'; value: string}
  | {type: 'ident'; value: string}
  | {type: 'op'; value: string}
  | {type: 'lparen'}
  | {type: 'rparen'}
  | {type: 'comma'}
  | {type: 'colon'};

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({type: 'lparen'});
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({type: 'rparen'});
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({type: 'comma'});
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({type: 'colon'});
      i++;
      continue;
    }

    // Multi-char comparison operators
    if (
      (ch === '>' || ch === '<' || ch === '!' || ch === '=') &&
      expr[i + 1] === '='
    ) {
      tokens.push({type: 'op', value: ch + '='});
      i += 2;
      continue;
    }
    if (ch === '<' && expr[i + 1] === '>') {
      tokens.push({type: 'op', value: '<>'});
      i += 2;
      continue;
    }
    if ('+-*/^><='.includes(ch)) {
      tokens.push({type: 'op', value: ch});
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let str = '';
      while (i < expr.length && expr[i] !== quote) {
        str += expr[i];
        i++;
      }
      if (i < expr.length) i++;
      tokens.push({type: 'string', value: str});
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i];
        i++;
      }
      // Support trailing % on numeric literal
      let isPct = false;
      if (i < expr.length && expr[i] === '%') {
        isPct = true;
        i++;
      }
      const parsed = Number(numStr);
      if (isNaN(parsed)) {
        throw new Error('#ERR!');
      }
      tokens.push({type: 'number', value: isPct ? parsed / 100 : parsed});
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) {
        ident += expr[i];
        i++;
      }
      tokens.push({type: 'ident', value: ident.toUpperCase()});
      continue;
    }

    throw new Error('#ERR!');
  }

  return tokens;
}

class FormulaError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export function evaluateSheet(
  doc: SpreadsheetDoc,
  extraBottomRow?: {cells: Record<string, {raw: string; style?: {numberFormat?: NumberFormat}}>}
): Record<string, EvaluatedCell> {
  const results: Record<string, EvaluatedCell> = {};
  const visiting = new Set<string>();
  const cache = new Map<string, EvaluatedCell>();

  const rows: Array<{
    id: string;
    cells: Record<string, {raw: string; style?: {numberFormat?: NumberFormat}}>;
    rowStyle?: {numberFormat?: NumberFormat};
  }> = [...doc.rows];

  if (extraBottomRow) {
    rows.push({
      id: '__last__',
      cells: extraBottomRow.cells,
    });
  }

  const colIndexById = new Map<string, number>();
  doc.columns.forEach((c, idx) => colIndexById.set(c.id, idx));

  function makeKey(rowIdx: number, colIdx: number): string {
    return `${rowIdx}:${colIdx}`;
  }

  function resolveRef(ref: string): {rowIdx: number; colIdx: number} | null {
    const match = /^([A-Z]+)([1-9][0-9]*)$/.exec(ref);
    if (!match) return null;
    const colIdx = letterToColumnIndex(match[1]);
    const rowIdx = parseInt(match[2], 10) - 1;
    if (colIdx < 0 || colIdx >= doc.columns.length) return null;
    if (rowIdx < 0 || rowIdx >= rows.length) return null;
    return {rowIdx, colIdx};
  }

  function getCellEvaluated(rowIdx: number, colIdx: number): EvaluatedCell {
    const key = makeKey(rowIdx, colIdx);
    const cached = cache.get(key);
    if (cached) return cached;

    if (visiting.has(key)) {
      throw new FormulaError('#CYCLE!');
    }

    const row = rows[rowIdx];
    const col = doc.columns[colIdx];
    if (!row || !col) {
      throw new FormulaError('#REF!');
    }

    const cell = row.cells[col.id];
    const raw = cell?.raw ?? '';
    const numFormat: NumberFormat =
      cell?.style?.numberFormat ?? row.rowStyle?.numberFormat ?? 'auto';

    if (!isFormulaString(raw)) {
      const numericValue = parseNumericString(raw);
      const displayValue =
        numericValue !== null && numFormat !== 'auto'
          ? formatNumericValue(numericValue, numFormat, raw)
          : raw;
      const evaluated: EvaluatedCell = {
        isFormula: false,
        raw,
        numericValue,
        displayValue,
        error: null,
      };
      cache.set(key, evaluated);
      return evaluated;
    }

    visiting.add(key);
    try {
      const expr = raw.trim().slice(1);
      if (!expr) {
        const emptyEval: EvaluatedCell = {
          isFormula: true,
          raw,
          numericValue: null,
          displayValue: '',
          error: null,
        };
        cache.set(key, emptyEval);
        return emptyEval;
      }

      const tokens = tokenize(expr);
      let pos = 0;

      const peek = (): Token | undefined => tokens[pos];
      const consume = (): Token => tokens[pos++];

      const collectRangeValues = (
        startRef: string,
        endRef: string
      ): Array<number | string | null> => {
        // Check whole-column range like B:B or A:C
        if (/^[A-Z]+$/.test(startRef) && /^[A-Z]+$/.test(endRef)) {
          const c1 = letterToColumnIndex(startRef);
          const c2 = letterToColumnIndex(endRef);
          if (
            c1 < 0 ||
            c2 < 0 ||
            c1 >= doc.columns.length ||
            c2 >= doc.columns.length
          ) {
            throw new FormulaError('#REF!');
          }
          const minC = Math.min(c1, c2);
          const maxC = Math.max(c1, c2);
          const vals: Array<number | string | null> = [];
          for (let r = 0; r < rowIdx; r++) {
            for (let c = minC; c <= maxC; c++) {
              const ev = getCellEvaluated(r, c);
              if (ev.error) throw new FormulaError(ev.error);
              if (ev.numericValue !== null) vals.push(ev.numericValue);
              else if (ev.raw.trim() !== '') vals.push(ev.raw);
            }
          }
          return vals;
        }

        const start = resolveRef(startRef);
        const end = resolveRef(endRef);
        if (!start || !end) throw new FormulaError('#REF!');

        const minR = Math.min(start.rowIdx, end.rowIdx);
        const maxR = Math.max(start.rowIdx, end.rowIdx);
        const minC = Math.min(start.colIdx, end.colIdx);
        const maxC = Math.max(start.colIdx, end.colIdx);

        const vals: Array<number | string | null> = [];
        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            const ev = getCellEvaluated(r, c);
            if (ev.error) throw new FormulaError(ev.error);
            if (ev.numericValue !== null) vals.push(ev.numericValue);
            else if (ev.raw.trim() !== '') vals.push(ev.raw);
          }
        }
        return vals;
      };

      const toNumber = (val: unknown): number => {
        if (typeof val === 'number') return val;
        if (typeof val === 'boolean') return val ? 1 : 0;
        if (typeof val === 'string') {
          const n = parseNumericString(val);
          return n ?? 0;
        }
        return 0;
      };

      const evalArgList = (): Array<number | string | null> => {
        const values: Array<number | string | null> = [];
        if (peek()?.type === 'rparen') return values;

        while (pos < tokens.length) {
          const cur = peek();
          const next = tokens[pos + 1];

          // Range expression: A1:A5 or B:B
          if (cur?.type === 'ident' && next?.type === 'colon') {
            const startIdent = (consume() as {type: 'ident'; value: string})
              .value;
            consume(); // colon
            const endToken = consume();
            if (endToken?.type !== 'ident') throw new FormulaError('#REF!');
            values.push(...collectRangeValues(startIdent, endToken.value));
          } else if (
            cur?.type === 'ident' &&
            cur.value === 'ABOVE' &&
            (next?.type === 'comma' || next?.type === 'rparen')
          ) {
            consume();
            for (let r = 0; r < rowIdx; r++) {
              const ev = getCellEvaluated(r, colIdx);
              if (ev.error) throw new FormulaError(ev.error);
              if (ev.numericValue !== null) values.push(ev.numericValue);
            }
          } else if (
            cur?.type === 'ident' &&
            /^[A-Z]+$/.test(cur.value) &&
            (next?.type === 'comma' || next?.type === 'rparen')
          ) {
            // Whole column shorthand like SUM(B) -> all rows above current row in column B
            const colLetter = (consume() as {type: 'ident'; value: string})
              .value;
            const targetCol = letterToColumnIndex(colLetter);
            if (targetCol < 0 || targetCol >= doc.columns.length) {
              throw new FormulaError('#REF!');
            }
            const limitRow =
              targetCol === colIdx ? rowIdx : doc.rows.length;
            for (let r = 0; r < limitRow; r++) {
              const ev = getCellEvaluated(r, targetCol);
              if (ev.error) throw new FormulaError(ev.error);
              if (ev.numericValue !== null) values.push(ev.numericValue);
            }
          } else {
            const val = parseComparison();
            values.push(val);
          }

          if (peek()?.type === 'comma') {
            consume();
          } else {
            break;
          }
        }
        return values;
      };

      const extractNumbers = (vals: Array<number | string | null>): number[] =>
        vals.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

      const parsePrimary = (): number | string => {
        const tok = peek();
        if (!tok) throw new FormulaError('#ERR!');

        if (tok.type === 'number') {
          consume();
          return tok.value;
        }
        if (tok.type === 'string') {
          consume();
          return tok.value;
        }
        if (tok.type === 'lparen') {
          consume();
          const val = parseComparison();
          if (peek()?.type !== 'rparen') throw new FormulaError('#ERR!');
          consume();
          return val;
        }
        if (tok.type === 'ident') {
          const ident = tok.value;
          consume();

          // Function call
          if (peek()?.type === 'lparen') {
            consume(); // (
            if (ident === 'IF') {
              const cond = parseComparison();
              if (peek()?.type !== 'comma') throw new FormulaError('#ERR!');
              consume();
              const trueVal = parseComparison();
              let falseVal: number | string = 0;
              if (peek()?.type === 'comma') {
                consume();
                falseVal = parseComparison();
              }
              if (peek()?.type !== 'rparen') throw new FormulaError('#ERR!');
              consume();
              return toNumber(cond) !== 0 ? trueVal : falseVal;
            }

            const args = evalArgList();
            if (peek()?.type !== 'rparen') throw new FormulaError('#ERR!');
            consume();

            const nums = extractNumbers(args);
            switch (ident) {
              case 'SUM':
                return nums.reduce((acc, n) => acc + n, 0);
              case 'AVERAGE':
              case 'AVG':
                if (nums.length === 0) throw new FormulaError('#DIV/0!');
                return nums.reduce((acc, n) => acc + n, 0) / nums.length;
              case 'MIN':
                return nums.length === 0 ? 0 : Math.min(...nums);
              case 'MAX':
                return nums.length === 0 ? 0 : Math.max(...nums);
              case 'COUNT':
                return nums.length;
              case 'COUNTA':
                return args.filter((v) => v !== null && String(v).trim() !== '').length;
              case 'PRODUCT':
                return nums.length === 0
                  ? 0
                  : nums.reduce((acc, n) => acc * n, 1);
              case 'MEDIAN': {
                if (nums.length === 0) return 0;
                const sorted = [...nums].sort((a, b) => a - b);
                const mid = Math.floor(sorted.length / 2);
                return sorted.length % 2 !== 0
                  ? sorted[mid]
                  : (sorted[mid - 1] + sorted[mid]) / 2;
              }
              case 'ABS':
                return nums.length === 0 ? 0 : Math.abs(nums[0]);
              case 'ROUND': {
                if (nums.length === 0) return 0;
                const digits = nums[1] ?? 0;
                const factor = Math.pow(10, Math.round(digits));
                return Math.round(nums[0] * factor) / factor;
              }
              default:
                throw new FormulaError('#NAME?');
            }
          }

          // Cell reference (e.g. B2)
          const ref = resolveRef(ident);
          if (!ref) throw new FormulaError('#REF!');
          const ev = getCellEvaluated(ref.rowIdx, ref.colIdx);
          if (ev.error) throw new FormulaError(ev.error);
          if (ev.numericValue !== null) return ev.numericValue;
          return ev.displayValue || 0;
        }

        throw new FormulaError('#ERR!');
      };

      const parseUnary = (): number | string => {
        const tok = peek();
        if (tok?.type === 'op' && (tok.value === '-' || tok.value === '+')) {
          consume();
          const val = parseUnary();
          return tok.value === '-' ? -toNumber(val) : toNumber(val);
        }
        return parsePrimary();
      };

      const isOp = (ops: string[]): boolean => {
        const tok = peek();
        return tok?.type === 'op' && ops.includes(tok.value);
      };

      const parsePower = (): number | string => {
        let left = parseUnary();
        while (isOp(['^'])) {
          consume();
          const right = parseUnary();
          left = Math.pow(toNumber(left), toNumber(right));
        }
        return left;
      };

      const parseTerm = (): number | string => {
        let left = parsePower();
        while (isOp(['*', '/'])) {
          const op = (consume() as {type: 'op'; value: string}).value;
          const right = parsePower();
          if (op === '*') {
            left = toNumber(left) * toNumber(right);
          } else {
            const divisor = toNumber(right);
            if (divisor === 0) throw new FormulaError('#DIV/0!');
            left = toNumber(left) / divisor;
          }
        }
        return left;
      };

      const parseAdditive = (): number | string => {
        let left = parseTerm();
        while (isOp(['+', '-'])) {
          const op = (consume() as {type: 'op'; value: string}).value;
          const right = parseTerm();
          left =
            op === '+'
              ? toNumber(left) + toNumber(right)
              : toNumber(left) - toNumber(right);
        }
        return left;
      };

      const parseComparison = (): number | string => {
        const left = parseAdditive();
        const tok = peek();
        if (
          tok?.type === 'op' &&
          ['=', '<>', '!=', '>', '<', '>=', '<='].includes(tok.value)
        ) {
          const op = (consume() as {type: 'op'; value: string}).value;
          const right = parseAdditive();
          const lNum = typeof left === 'number' ? left : parseNumericString(String(left));
          const rNum = typeof right === 'number' ? right : parseNumericString(String(right));
          const l = lNum ?? String(left);
          const r = rNum ?? String(right);
          let cond = false;
          if (op === '=') cond = l === r;
          else if (op === '<>' || op === '!=') cond = l !== r;
          else if (op === '>') cond = Number(l) > Number(r);
          else if (op === '<') cond = Number(l) < Number(r);
          else if (op === '>=') cond = Number(l) >= Number(r);
          else if (op === '<=') cond = Number(l) <= Number(r);
          return cond ? 1 : 0;
        }
        return left;
      };

      const resultVal = parseComparison();
      if (pos < tokens.length) {
        throw new FormulaError('#ERR!');
      }

      if (typeof resultVal === 'number') {
        const evaluated: EvaluatedCell = {
          isFormula: true,
          raw,
          numericValue: resultVal,
          displayValue: formatNumericValue(resultVal, numFormat),
          error: null,
        };
        cache.set(key, evaluated);
        return evaluated;
      }

      const evaluated: EvaluatedCell = {
        isFormula: true,
        raw,
        numericValue: parseNumericString(String(resultVal)),
        displayValue: String(resultVal),
        error: null,
      };
      cache.set(key, evaluated);
      return evaluated;
    } catch (err) {
      const code = err instanceof FormulaError ? err.code : '#ERR!';
      const errorEval: EvaluatedCell = {
        isFormula: true,
        raw,
        numericValue: null,
        displayValue: code,
        error: code,
      };
      cache.set(key, errorEval);
      return errorEval;
    } finally {
      visiting.delete(key);
    }
  }

  rows.forEach((row, rIdx) => {
    doc.columns.forEach((col, cIdx) => {
      const cellId = `${row.id}:${col.id}`;
      results[cellId] = getCellEvaluated(rIdx, cIdx);
    });
  });

  return results;
}

export function getNumericColumns(
  doc: SpreadsheetDoc,
  evaluated: Record<string, EvaluatedCell>
): Array<{column: ColumnDef; colIndex: number; letter: string; numericRowIndices: number[]}> {
  return doc.columns
    .map((column, colIndex) => {
      const numericRowIndices: number[] = [];
      doc.rows.forEach((row, rIdx) => {
        const ev = evaluated[`${row.id}:${column.id}`];
        if (ev && !ev.error && ev.numericValue !== null) {
          numericRowIndices.push(rIdx);
        }
      });
      return {
        column,
        colIndex,
        letter: columnIndexToLetter(colIndex),
        numericRowIndices,
      };
    })
    .filter((entry) => entry.numericRowIndices.length > 0);
}

export function generateFormulaSuggestions(
  doc: SpreadsheetDoc,
  evaluated: Record<string, EvaluatedCell>,
  preferredColumnId?: string
): FormulaSuggestion[] {
  const numericCols = getNumericColumns(doc, evaluated);
  if (numericCols.length === 0 || doc.rows.length === 0) return [];

  // Prefer the focused column if it has numbers; otherwise pick the last numeric column (often Amount/Price/Value)
  const target =
    numericCols.find((c) => c.column.id === preferredColumnId) ??
    numericCols[numericCols.length - 1];

  // Determine the contiguous data range excluding trailing summary formula rows if possible,
  // or using all rows if the user hasn't added a summary row yet.
  let endRowIdx = doc.rows.length - 1;
  while (endRowIdx > 0) {
    const row = doc.rows[endRowIdx];
    const cell = row.cells[target.column.id];
    if (cell && isFormulaString(cell.raw)) {
      endRowIdx--;
    } else {
      break;
    }
  }

  const values: number[] = [];
  let firstDataRowIdx = -1;
  let lastDataRowIdx = -1;
  let hasCurrencyHint = false;

  for (let r = 0; r <= endRowIdx; r++) {
    const row = doc.rows[r];
    const cell = row.cells[target.column.id];
    const ev = evaluated[`${row.id}:${target.column.id}`];
    if (ev && !ev.error && ev.numericValue !== null) {
      if (firstDataRowIdx === -1) firstDataRowIdx = r;
      lastDataRowIdx = r;
      values.push(ev.numericValue);
      if (
        cell?.style?.numberFormat === 'currency' ||
        row.rowStyle?.numberFormat === 'currency' ||
        cell?.raw.trim().startsWith('$')
      ) {
        hasCurrencyHint = true;
      }
    }
  }

  if (values.length === 0 || firstDataRowIdx === -1) return [];

  const rangeStr = `${target.letter}${firstDataRowIdx + 1}:${target.letter}${lastDataRowIdx + 1}`;
  const fmt: NumberFormat = hasCurrencyHint ? 'currency' : 'auto';

  const sumVal = values.reduce((a, b) => a + b, 0);
  const avgVal = sumVal / values.length;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const countVal = values.length;

  const suggestions: Array<{
    fn: FormulaFunctionName;
    label: string;
    suggestedRowLabel: string;
    val: number;
    fmtOverride?: NumberFormat;
    hint: string;
  }> = [
    {
      fn: 'SUM',
      label: 'SUM',
      suggestedRowLabel: 'Total',
      val: sumVal,
      hint: `Sum of ${rangeStr}`,
    },
    {
      fn: 'AVERAGE',
      label: 'AVG',
      suggestedRowLabel: 'Average',
      val: avgVal,
      hint: `Mean across ${countVal} entries`,
    },
    {
      fn: 'MIN',
      label: 'MIN',
      suggestedRowLabel: 'Minimum',
      val: minVal,
      hint: `Lowest in ${target.column.name}`,
    },
    {
      fn: 'MAX',
      label: 'MAX',
      suggestedRowLabel: 'Maximum',
      val: maxVal,
      hint: `Highest in ${target.column.name}`,
    },
    {
      fn: 'COUNT',
      label: 'COUNT',
      suggestedRowLabel: 'Count',
      val: countVal,
      fmtOverride: 'auto',
      hint: `Numeric entries in ${target.letter}`,
    },
  ];

  return suggestions.map((s) => ({
    id: `${target.column.id}_${s.fn}`,
    fn: s.fn,
    label: s.label,
    suggestedRowLabel: s.suggestedRowLabel,
    formula: `=${s.fn}(${rangeStr})`,
    columnId: target.column.id,
    columnLetter: target.letter,
    columnName: target.column.name,
    previewValue: formatNumericValue(s.val, s.fmtOverride ?? fmt),
    numericPreview: s.val,
    hint: s.hint,
  }));
}

export function shiftFormulaRowRefs(
  formula: string,
  fromRow1Based: number,
  delta: number
): string {
  if (!isFormulaString(formula)) return formula;
  return formula.replace(/\b([A-Z]+)([1-9][0-9]*)\b/g, (match, col, rowStr) => {
    const rowNum = parseInt(rowStr, 10);
    if (rowNum >= fromRow1Based) {
      const next = Math.max(1, rowNum + delta);
      return `${col}${next}`;
    }
    return match;
  });
}

export function exportSheetToCsv(
  doc: SpreadsheetDoc,
  evaluated: Record<string, EvaluatedCell>
): string {
  const escapeCsv = (val: string): string => {
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  const header = doc.columns.map((c) => escapeCsv(c.name)).join(',');
  const lines = doc.rows.map((row) =>
    doc.columns
      .map((col) => {
        const ev = evaluated[`${row.id}:${col.id}`];
        return escapeCsv(ev ? ev.displayValue : row.cells[col.id]?.raw ?? '');
      })
      .join(',')
  );
  return [header, ...lines].join('\n');
}

export function parseCsvToDoc(csvText: string, title: string): SpreadsheetDoc {
  const rowsRaw: string[][] = [];
  let current: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      current.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      current.push(field);
      if (current.some((cell) => cell.trim() !== '')) {
        rowsRaw.push(current);
      }
      current = [];
      field = '';
    } else {
      field += ch;
    }
  }
  current.push(field);
  if (current.some((cell) => cell.trim() !== '')) {
    rowsRaw.push(current);
  }

  const maxCols = Math.max(
    2,
    rowsRaw.reduce((max, r) => Math.max(max, r.length), 0)
  );
  const firstRow = rowsRaw[0] ?? [];
  const columns: ColumnDef[] = Array.from({length: maxCols}, (_, idx) => ({
    id: `col_${Date.now()}_${idx}`,
    name: firstRow[idx]?.trim() || `Column ${columnIndexToLetter(idx)}`,
  }));

  const dataRows = rowsRaw.slice(1);
  const rows: RowData[] = (dataRows.length > 0 ? dataRows : [[]]).map(
    (r, rIdx) => {
      const cells: Record<string, {raw: string}> = {};
      columns.forEach((col, cIdx) => {
        cells[col.id] = {raw: r[cIdx] ?? ''};
      });
      return {
        id: `row_${Date.now()}_${rIdx}`,
        cells,
      };
    }
  );

  return {
    id: `sheet_${Date.now()}`,
    title: title || 'Imported Sheet',
    updatedAt: Date.now(),
    columns,
    rows,
  };
}
