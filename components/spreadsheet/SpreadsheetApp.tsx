'use client';

import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useSyncExternalStore,
} from 'react';
import {Plus, Columns3, FunctionSquare, Palette, X} from 'lucide-react';
import {
  CellStyle,
  ColumnDef,
  FormulaSuggestion,
  RowData,
  SelectedCellTarget,
  SpreadsheetDoc,
} from '@/lib/spreadsheet/types';
import {
  columnIndexToLetter,
  evaluateSheet,
  exportSheetToCsv,
  generateFormulaSuggestions,
  parseCsvToDoc,
  shiftFormulaRowRefs,
} from '@/lib/spreadsheet/formulaEngine';
import {createBlankSheet, createStarterSheets} from '@/lib/spreadsheet/presets';
import {TopBar} from './TopBar';
import {ColumnHeaderBar} from './ColumnHeaderBar';
import {SpreadsheetRow} from './SpreadsheetRow';
import {LastFormulaRow} from './LastFormulaRow';
import {FormulaEditorSheet} from './FormulaEditorSheet';
import {FormatBottomSheet, FormatScope} from './FormatBottomSheet';
import {ColumnModal} from './ColumnModal';
import {SheetsDrawer} from './SheetsDrawer';

const STORAGE_KEY = 'tallysheet_workspace_v1';
const THEME_KEY = 'tallysheet_theme_v1';

interface WorkspaceState {
  sheets: SpreadsheetDoc[];
  activeSheetId: string;
}

const DEFAULT_WORKSPACE: WorkspaceState = {
  sheets: createStarterSheets(),
  activeSheetId: 'sheet_expenses',
};

let clientWorkspaceCache: WorkspaceState | null = null;
const workspaceListeners = new Set<() => void>();

function getWorkspaceSnapshot(): WorkspaceState {
  if (!clientWorkspaceCache) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
        if (Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
          const validActive = parsed.sheets.some(
            (s) => s.id === parsed.activeSheetId
          );
          clientWorkspaceCache = {
            sheets: parsed.sheets,
            activeSheetId:
              validActive && parsed.activeSheetId
                ? parsed.activeSheetId
                : parsed.sheets[0].id,
          };
        }
      }
    } catch {
      // Fallback to starter workspace
    }
    if (!clientWorkspaceCache) {
      clientWorkspaceCache = DEFAULT_WORKSPACE;
    }
  }
  return clientWorkspaceCache;
}

function getWorkspaceServerSnapshot(): WorkspaceState {
  return DEFAULT_WORKSPACE;
}

function subscribeWorkspace(listener: () => void) {
  workspaceListeners.add(listener);
  return () => workspaceListeners.delete(listener);
}

function setWorkspaceState(
  updater: (prev: WorkspaceState) => WorkspaceState
) {
  const next = updater(getWorkspaceSnapshot());
  clientWorkspaceCache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  workspaceListeners.forEach((l) => l());
}

let clientDarkCache: boolean | null = null;
const themeListeners = new Set<() => void>();

function getThemeSnapshot(): boolean {
  if (clientDarkCache === null) {
    try {
      clientDarkCache = localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      clientDarkCache = false;
    }
  }
  return clientDarkCache;
}

function getThemeServerSnapshot(): boolean {
  return false;
}

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => themeListeners.delete(listener);
}

function setThemeDark(next: boolean) {
  clientDarkCache = next;
  try {
    localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
  } catch {
    // Ignore
  }
  themeListeners.forEach((l) => l());
}

export function SpreadsheetApp() {
  const workspace = useSyncExternalStore(
    subscribeWorkspace,
    getWorkspaceSnapshot,
    getWorkspaceServerSnapshot
  );
  const {sheets, activeSheetId} = workspace;

  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  // Pure DOM sync for dark class (no setState)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const [undoStack, setUndoStack] = useState<SpreadsheetDoc[]>([]);
  const [selectedTarget, setSelectedTarget] =
    useState<SelectedCellTarget | null>(null);
  const [editingTarget, setEditingTarget] =
    useState<SelectedCellTarget | null>(null);
  const [lastRowAutoFocus, setLastRowAutoFocus] =
    useState<SelectedCellTarget | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [formulaModal, setFormulaModal] = useState<{
    isOpen: boolean;
    rowId: string;
    columnId: string;
    draftFormula: string;
  }>({
    isOpen: false,
    rowId: '__last__',
    columnId: '',
    draftFormula: '=',
  });

  const [formatModal, setFormatModal] = useState<{
    isOpen: boolean;
    rowId: string;
    columnId: string;
    initialScope: FormatScope;
    keyNonce: number;
  }>({
    isOpen: false,
    rowId: '',
    columnId: '',
    initialScope: 'cell',
    keyNonce: 0,
  });

  const [columnModal, setColumnModal] = useState<{
    isOpen: boolean;
    editingColumn: ColumnDef | null;
    keyNonce: number;
  }>({
    isOpen: false,
    editingColumn: null,
    keyNonce: 0,
  });

  const [suggestionColId, setSuggestionColId] = useState<string | undefined>(
    undefined
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const activeDoc = useMemo(
    () => sheets.find((s) => s.id === activeSheetId) ?? sheets[0],
    [sheets, activeSheetId]
  );

  const updateActiveDoc = useCallback(
    (updater: (doc: SpreadsheetDoc) => SpreadsheetDoc, recordUndo = true) => {
      setWorkspaceState((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) => {
          if (s.id !== activeDoc.id) return s;
          if (recordUndo) {
            setUndoStack((stack) => [...stack.slice(-24), s]);
          }
          return {...updater(s), updatedAt: Date.now()};
        }),
      }));
    },
    [activeDoc.id]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setWorkspaceState((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) => (s.id === previous.id ? previous : s)),
      }));
      showToast('Reverted last change');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  const evaluated = useMemo(() => evaluateSheet(activeDoc), [activeDoc]);

  const suggestions = useMemo(
    () =>
      generateFormulaSuggestions(
        activeDoc,
        evaluated,
        suggestionColId ?? selectedTarget?.columnId
      ),
    [activeDoc, evaluated, suggestionColId, selectedTarget?.columnId]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return activeDoc.rows.map((row, idx) => ({row, originalIndex: idx}));
    }
    return activeDoc.rows
      .map((row, idx) => ({row, originalIndex: idx}))
      .filter(({row}) =>
        activeDoc.columns.some((col) => {
          const raw = row.cells[col.id]?.raw ?? '';
          const disp = evaluated[`${row.id}:${col.id}`]?.displayValue ?? '';
          return (
            raw.toLowerCase().includes(q) || disp.toLowerCase().includes(q)
          );
        })
      );
  }, [activeDoc, evaluated, searchQuery]);

  const handleUpdateCellRaw = useCallback(
    (rowId: string, colId: string, raw: string) => {
      updateActiveDoc((doc) => ({
        ...doc,
        rows: doc.rows.map((r) => {
          if (r.id !== rowId) return r;
          const prevCell = r.cells[colId];
          if ((prevCell?.raw ?? '') === raw) return r;
          return {
            ...r,
            cells: {
              ...r.cells,
              [colId]: {
                ...prevCell,
                raw,
              },
            },
          };
        }),
      }));
    },
    [updateActiveDoc]
  );

  const handleAddRow = useCallback(() => {
    const newRowId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const firstColId = activeDoc.columns[0]?.id ?? '';
    updateActiveDoc((doc) => ({
      ...doc,
      rows: [
        ...doc.rows,
        {
          id: newRowId,
          cells: {},
        },
      ],
    }));
    if (firstColId) {
      const target = {rowId: newRowId, columnId: firstColId};
      setSelectedTarget(target);
      setEditingTarget(target);
    }
  }, [activeDoc.columns, updateActiveDoc]);

  const handleInsertRowBelow = useCallback(
    (rowIndex: number) => {
      const newRowId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const firstColId = activeDoc.columns[0]?.id ?? '';
      const insertAt1Based = rowIndex + 2;
      updateActiveDoc((doc) => {
        const updatedRows = doc.rows.map((r) => {
          const nextCells: typeof r.cells = {};
          for (const [cId, cell] of Object.entries(r.cells)) {
            nextCells[cId] = {
              ...cell,
              raw: shiftFormulaRowRefs(cell.raw, insertAt1Based, 1),
            };
          }
          return {...r, cells: nextCells};
        });
        updatedRows.splice(rowIndex + 1, 0, {id: newRowId, cells: {}});
        return {...doc, rows: updatedRows};
      });
      if (firstColId) {
        const target = {rowId: newRowId, columnId: firstColId};
        setSelectedTarget(target);
        setEditingTarget(target);
      }
    },
    [activeDoc.columns, updateActiveDoc]
  );

  const handleDuplicateRow = useCallback(
    (rowIndex: number) => {
      const source = activeDoc.rows[rowIndex];
      if (!source) return;
      const newRowId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const clonedCells: RowData['cells'] = {};
      for (const [k, v] of Object.entries(source.cells)) {
        clonedCells[k] = {
          raw: v.raw,
          style: v.style ? {...v.style} : undefined,
        };
      }
      updateActiveDoc((doc) => {
        const nextRows = [...doc.rows];
        nextRows.splice(rowIndex + 1, 0, {
          id: newRowId,
          cells: clonedCells,
          rowStyle: source.rowStyle ? {...source.rowStyle} : undefined,
        });
        return {...doc, rows: nextRows};
      });
      showToast('Row duplicated');
    },
    [activeDoc.rows, updateActiveDoc, showToast]
  );

  const handleDeleteRow = useCallback(
    (rowIndex: number) => {
      const deletedRowNum = rowIndex + 1;
      updateActiveDoc((doc) => {
        const remaining = doc.rows.filter((_, idx) => idx !== rowIndex);
        const adjusted = remaining.map((r) => {
          const nextCells: typeof r.cells = {};
          for (const [cId, cell] of Object.entries(r.cells)) {
            nextCells[cId] = {
              ...cell,
              raw: shiftFormulaRowRefs(cell.raw, deletedRowNum + 1, -1),
            };
          }
          return {...r, cells: nextCells};
        });
        return {...doc, rows: adjusted};
      });
      setSelectedTarget(null);
      setEditingTarget(null);
      showToast('Row deleted');
    },
    [updateActiveDoc, showToast]
  );

  const handleAdvanceToNextRow = useCallback(
    (rowIndex: number, colId: string) => {
      const nextRow = activeDoc.rows[rowIndex + 1];
      if (nextRow) {
        const target = {rowId: nextRow.id, columnId: colId};
        setSelectedTarget(target);
        setEditingTarget(target);
      } else {
        setEditingTarget(null);
        const lastTarget = {rowId: '__last__', columnId: colId};
        setSelectedTarget(lastTarget);
        setLastRowAutoFocus(lastTarget);
      }
    },
    [activeDoc.rows]
  );

  const handleCommitNewRowFromLast = useCallback(
    (draftCells: Record<string, string>, focusNext: boolean) => {
      const newRowId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const cells: RowData['cells'] = {};
      activeDoc.columns.forEach((col) => {
        const raw = draftCells[col.id] ?? '';
        if (raw !== '') {
          cells[col.id] = {
            raw,
            style: col.type === 'number' ? {align: 'right'} : undefined,
          };
        }
      });

      updateActiveDoc((doc) => ({
        ...doc,
        rows: [
          ...doc.rows,
          {
            id: newRowId,
            cells,
          },
        ],
      }));

      if (focusNext) {
        const firstColId = activeDoc.columns[0]?.id ?? '';
        const target = {rowId: '__last__', columnId: firstColId};
        setSelectedTarget(target);
        setLastRowAutoFocus(target);
      }
    },
    [activeDoc.columns, updateActiveDoc]
  );

  const handleApplySuggestion = useCallback(
    (suggestion: FormulaSuggestion) => {
      const newRowId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const labelCol = activeDoc.columns.find((c) => c.id !== suggestion.columnId);

      const cells: RowData['cells'] = {};
      if (labelCol) {
        cells[labelCol.id] = {
          raw: suggestion.suggestedRowLabel,
          style: {bold: true},
        };
      }

      const usesCurrency = activeDoc.rows.some(
        (r) =>
          r.cells[suggestion.columnId]?.style?.numberFormat === 'currency' ||
          r.cells[suggestion.columnId]?.raw.trim().startsWith('$')
      );

      cells[suggestion.columnId] = {
        raw: suggestion.formula,
        style: {
          bold: true,
          align: 'right',
          textColor: 'teal',
          numberFormat:
            usesCurrency && suggestion.fn !== 'COUNT' ? 'currency' : 'auto',
        },
      };

      updateActiveDoc((doc) => ({
        ...doc,
        rows: [
          ...doc.rows,
          {
            id: newRowId,
            cells,
            rowStyle: {bgColor: 'teal'},
          },
        ],
      }));
      showToast(`Applied ${suggestion.label} formula`);
    },
    [activeDoc.columns, activeDoc.rows, updateActiveDoc, showToast]
  );

  const handleOpenFormulaEditor = useCallback(
    (rowId: string, colId: string, overrideInitial?: string) => {
      let initial = overrideInitial ?? '=';
      if (overrideInitial === undefined && rowId !== '__last__') {
        const row = activeDoc.rows.find((r) => r.id === rowId);
        initial = row?.cells[colId]?.raw || '=';
      }
      const normalized = initial.trim().startsWith('=')
        ? initial
        : initial
          ? `=${initial}`
          : '=';
      setSelectedTarget({rowId, columnId: colId});
      setEditingTarget(null);
      setFormulaModal({
        isOpen: true,
        rowId,
        columnId: colId,
        draftFormula: normalized,
      });
    },
    [activeDoc.rows]
  );

  const handleApplyFormulaFromBuilder = useCallback(
    (formulaStr: string) => {
      const {rowId, columnId} = formulaModal;
      if (rowId === '__last__') {
        if (formulaStr.trim()) {
          const newRowId = `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const labelCol = activeDoc.columns.find((c) => c.id !== columnId);
          const cells: RowData['cells'] = {
            [columnId]: {
              raw: formulaStr,
              style: {bold: true, align: 'right', textColor: 'teal'},
            },
          };
          if (labelCol) {
            cells[labelCol.id] = {raw: 'Calculated', style: {bold: true}};
          }
          updateActiveDoc((doc) => ({
            ...doc,
            rows: [
              ...doc.rows,
              {id: newRowId, cells, rowStyle: {bgColor: 'slate'}},
            ],
          }));
        }
      } else {
        handleUpdateCellRaw(rowId, columnId, formulaStr);
      }
      setFormulaModal((prev) => ({...prev, isOpen: false}));
    },
    [formulaModal, activeDoc.columns, updateActiveDoc, handleUpdateCellRaw]
  );

  const handlePickCellRef = useCallback((ref: string) => {
    setFormulaModal((prev) => {
      const trimmed = prev.draftFormula.trim();
      let next = `=${ref}`;
      if (!trimmed || trimmed === '=') {
        next = `=${ref}`;
      } else if (trimmed.endsWith('()')) {
        next = `${trimmed.slice(0, -1)}${ref})`;
      } else {
        const singleArgMatch = /^(=[A-Z]+\()([A-Z]+[1-9][0-9]*)\)$/.exec(
          trimmed
        );
        if (singleArgMatch && singleArgMatch[2] !== ref) {
          next = `${singleArgMatch[1]}${singleArgMatch[2]}:${ref})`;
        } else if (/[+\-*/(,]$/.test(trimmed)) {
          next = `${trimmed}${ref}`;
        } else if (trimmed.endsWith(')')) {
          next = `${trimmed.slice(0, -1)},${ref})`;
        } else {
          next = `${trimmed}+${ref}`;
        }
      }
      return {...prev, draftFormula: next};
    });
  }, []);

  const handleOpenFormatSheet = useCallback(
    (rowId: string, colId: string, initialScope: FormatScope = 'cell') => {
      if (!rowId || rowId === '__last__') {
        if (activeDoc.rows.length === 0) {
          showToast('Add a row first to format cells');
          return;
        }
        const fallbackRow = activeDoc.rows[activeDoc.rows.length - 1];
        const fallbackCol = colId || activeDoc.columns[0]?.id || '';
        setSelectedTarget({rowId: fallbackRow.id, columnId: fallbackCol});
        setFormatModal((prev) => ({
          isOpen: true,
          rowId: fallbackRow.id,
          columnId: fallbackCol,
          initialScope,
          keyNonce: prev.keyNonce + 1,
        }));
        return;
      }
      setSelectedTarget({rowId, columnId: colId});
      setFormatModal((prev) => ({
        isOpen: true,
        rowId,
        columnId: colId,
        initialScope,
        keyNonce: prev.keyNonce + 1,
      }));
    },
    [activeDoc.rows, activeDoc.columns, showToast]
  );

  const handleUpdateStyle = useCallback(
    (scope: FormatScope, patch: Partial<CellStyle>) => {
      const {rowId, columnId} = formatModal;
      updateActiveDoc((doc) => ({
        ...doc,
        rows: doc.rows.map((r) => {
          if (r.id !== rowId) return r;
          if (scope === 'row') {
            return {
              ...r,
              rowStyle: {...r.rowStyle, ...patch},
            };
          }
          const prevCell = r.cells[columnId] ?? {raw: ''};
          return {
            ...r,
            cells: {
              ...r.cells,
              [columnId]: {
                ...prevCell,
                style: {...prevCell.style, ...patch},
              },
            },
          };
        }),
      }));
    },
    [formatModal, updateActiveDoc]
  );

  const handleResetStyle = useCallback(
    (scope: FormatScope) => {
      const {rowId, columnId} = formatModal;
      updateActiveDoc((doc) => ({
        ...doc,
        rows: doc.rows.map((r) => {
          if (r.id !== rowId) return r;
          if (scope === 'row') {
            return {...r, rowStyle: undefined};
          }
          const prevCell = r.cells[columnId];
          if (!prevCell) return r;
          return {
            ...r,
            cells: {
              ...r.cells,
              [columnId]: {raw: prevCell.raw},
            },
          };
        }),
      }));
    },
    [formatModal, updateActiveDoc]
  );

  const handleSaveColumn = useCallback(
    (name: string, type: 'text' | 'number') => {
      const editing = columnModal.editingColumn;
      if (editing) {
        updateActiveDoc((doc) => ({
          ...doc,
          columns: doc.columns.map((c) =>
            c.id === editing.id ? {...c, name, type} : c
          ),
        }));
      } else {
        const newColId = `col_${Date.now()}`;
        updateActiveDoc((doc) => ({
          ...doc,
          columns: [...doc.columns, {id: newColId, name, type}],
        }));
        showToast(`Added column "${name}"`);
      }
      setColumnModal((prev) => ({...prev, isOpen: false, editingColumn: null}));
    },
    [columnModal.editingColumn, updateActiveDoc, showToast]
  );

  const handleDeleteColumn = useCallback(() => {
    const editing = columnModal.editingColumn;
    if (!editing || activeDoc.columns.length <= 1) return;
    updateActiveDoc((doc) => ({
      ...doc,
      columns: doc.columns.filter((c) => c.id !== editing.id),
    }));
    setColumnModal((prev) => ({...prev, isOpen: false, editingColumn: null}));
    showToast(`Removed column "${editing.name}"`);
  }, [columnModal.editingColumn, activeDoc.columns.length, updateActiveDoc, showToast]);

  const handleCreateSheet = useCallback(() => {
    const newDoc = createBlankSheet(`Sheet ${sheets.length + 1}`);
    setWorkspaceState((prev) => ({
      sheets: [newDoc, ...prev.sheets],
      activeSheetId: newDoc.id,
    }));
    setUndoStack([]);
    setSelectedTarget(null);
    setSearchQuery('');
    const firstCol = newDoc.columns[0]?.id;
    const firstRow = newDoc.rows[0]?.id;
    if (firstCol && firstRow) {
      setEditingTarget({rowId: firstRow, columnId: firstCol});
    }
  }, [sheets.length]);

  const handleDeleteSheet = useCallback(
    (id: string) => {
      if (sheets.length <= 1) return;
      setWorkspaceState((prev) => {
        const remaining = prev.sheets.filter((s) => s.id !== id);
        return {
          sheets: remaining,
          activeSheetId:
            prev.activeSheetId === id && remaining.length > 0
              ? remaining[0].id
              : prev.activeSheetId,
        };
      });
      showToast('Sheet deleted');
    },
    [sheets.length, showToast]
  );

  const handleExportCsv = useCallback(() => {
    const csv = exportSheetToCsv(activeDoc, evaluated);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = activeDoc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    link.download = `${safeName || 'tallysheet'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported CSV');
  }, [activeDoc, evaluated, showToast]);

  const handleImportCsv = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        if (!text.trim()) return;
        const baseName = file.name.replace(/\.csv$/i, '');
        const imported = parseCsvToDoc(text, baseName);
        setWorkspaceState((prev) => ({
          sheets: [imported, ...prev.sheets],
          activeSheetId: imported.id,
        }));
        setUndoStack([]);
        showToast(`Imported "${imported.title}"`);
      };
      reader.readAsText(file);
    },
    [showToast]
  );

  const formatTargetRow = activeDoc.rows.find((r) => r.id === formatModal.rowId);
  const formatRowIndex = activeDoc.rows.findIndex(
    (r) => r.id === formatModal.rowId
  );
  const formatColIndex = activeDoc.columns.findIndex(
    (c) => c.id === formatModal.columnId
  );
  const formatCellLabel = `${columnIndexToLetter(Math.max(0, formatColIndex))}${Math.max(1, formatRowIndex + 1)}`;

  const activeColForBar =
    selectedTarget?.columnId ??
    activeDoc.columns.find((c) => c.type === 'number')?.id ??
    activeDoc.columns[activeDoc.columns.length - 1]?.id ??
    '';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <SheetsDrawer
        isOpenMobile={isDrawerOpen}
        sheets={sheets}
        activeSheetId={activeDoc.id}
        onCloseMobile={() => setIsDrawerOpen(false)}
        onSelectSheet={(id) => {
          setWorkspaceState((prev) => ({...prev, activeSheetId: id}));
          setUndoStack([]);
          setSelectedTarget(null);
          setEditingTarget(null);
          setSearchQuery('');
        }}
        onCreateSheet={handleCreateSheet}
        onDeleteSheet={handleDeleteSheet}
        onImportCsv={handleImportCsv}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          sheetTitle={activeDoc.title}
          onRenameSheet={(nextTitle) =>
            updateActiveDoc((doc) => ({...doc, title: nextTitle}))
          }
          onOpenSheetsDrawer={() => setIsDrawerOpen(true)}
          onExportCsv={handleExportCsv}
          canUndo={undoStack.length > 0}
          onUndo={handleUndo}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isDark={isDark}
          onToggleTheme={() => setThemeDark(!isDark)}
        />

        <main className="flex-1 w-full max-w-4xl mx-auto pb-28">
          <ColumnHeaderBar
            columns={activeDoc.columns}
            rowCount={activeDoc.rows.length}
            onEditColumn={(col) =>
              setColumnModal((prev) => ({
                isOpen: true,
                editingColumn: col,
                keyNonce: prev.keyNonce + 1,
              }))
            }
            onAddColumn={() =>
              setColumnModal((prev) => ({
                isOpen: true,
                editingColumn: null,
                keyNonce: prev.keyNonce + 1,
              }))
            }
          />

          {filteredRows.length === 0 && searchQuery.trim() !== '' ? (
            <div className="px-6 py-12 text-center border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                No rows match &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium"
              >
                Clear Filter
              </button>
            </div>
          ) : activeDoc.rows.length === 0 ? (
            <div className="px-6 py-10 text-center border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                This sheet has no rows yet. Start typing below or add a row.
              </p>
              <button
                type="button"
                onClick={handleAddRow}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add First Row</span>
              </button>
            </div>
          ) : (
            <div>
              {filteredRows.map(({row, originalIndex}) => (
                <SpreadsheetRow
                  key={row.id}
                  row={row}
                  rowIndex={originalIndex}
                  columns={activeDoc.columns}
                  evaluated={evaluated}
                  selectedTarget={selectedTarget}
                  editingTarget={editingTarget}
                  isFormulaPickingMode={formulaModal.isOpen}
                  onStartEdit={(rowId, colId) => {
                    setSelectedTarget({rowId, columnId: colId});
                    setEditingTarget({rowId, columnId: colId});
                  }}
                  onEndEdit={() => setEditingTarget(null)}
                  onUpdateCellRaw={handleUpdateCellRaw}
                  onPickCellRef={handlePickCellRef}
                  onOpenFormulaEditor={(rowId, colId) =>
                    handleOpenFormulaEditor(rowId, colId)
                  }
                  onOpenFormatSheet={(rowId, colId) =>
                    handleOpenFormatSheet(rowId, colId, 'row')
                  }
                  onInsertRowBelow={handleInsertRowBelow}
                  onDuplicateRow={handleDuplicateRow}
                  onDeleteRow={handleDeleteRow}
                  onAdvanceToNextRow={handleAdvanceToNextRow}
                />
              ))}
            </div>
          )}

          {searchQuery.trim() === '' && (
            <LastFormulaRow
              doc={activeDoc}
              evaluated={evaluated}
              suggestions={suggestions}
              selectedTarget={selectedTarget}
              autoFocusTarget={lastRowAutoFocus}
              activeSuggestionColId={suggestionColId}
              onChangeSuggestionColumn={setSuggestionColId}
              onClearAutoFocus={() => setLastRowAutoFocus(null)}
              onSelectCell={(rowId, colId) => {
                setSelectedTarget({rowId, columnId: colId});
                setEditingTarget(null);
              }}
              onCommitNewRowFromLast={handleCommitNewRowFromLast}
              onApplySuggestion={handleApplySuggestion}
              onOpenFormulaBuilderForLastRow={(colId, currentDraft) =>
                handleOpenFormulaEditor('__last__', colId, currentDraft || '=')
              }
            />
          )}
        </main>

        {toastMessage && !formulaModal.isOpen && (
          <div className="fixed bottom-[72px] left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-40 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg flex items-center gap-2 whitespace-nowrap">
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-white dark:hover:text-slate-900"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!formulaModal.isOpen && (
          <div className="fixed bottom-0 left-0 right-0 lg:left-64 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe">
            <div className="max-w-4xl mx-auto h-[60px] px-3 sm:px-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleAddRow}
                className="flex-1 sm:flex-none min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.98] text-white text-sm font-medium flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Row</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setColumnModal((prev) => ({
                    isOpen: true,
                    editingColumn: null,
                    keyNonce: prev.keyNonce + 1,
                  }))
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-800 dark:text-slate-100 text-sm font-medium flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0"
              >
                <Columns3 className="w-4 h-4" aria-hidden="true" />
                <span>Add Col</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenFormulaEditor(
                    selectedTarget?.rowId ?? '__last__',
                    activeColForBar
                  )
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] text-teal-700 dark:text-teal-300 text-sm font-mono font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0"
                aria-label="Open formula builder"
              >
                <FunctionSquare className="w-4 h-4" aria-hidden="true" />
                <span>fx</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenFormatSheet(
                    selectedTarget?.rowId ??
                      activeDoc.rows[activeDoc.rows.length - 1]?.id ??
                      '',
                    activeColForBar,
                    'cell'
                  )
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-800 dark:text-slate-100 text-sm font-medium flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0"
                aria-label="Format selected cell or row"
              >
                <Palette className="w-4 h-4" aria-hidden="true" />
                <span>Format</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {formulaModal.isOpen && (
        <FormulaEditorSheet
          doc={activeDoc}
          targetRowId={formulaModal.rowId}
          targetColumnId={formulaModal.columnId}
          formula={formulaModal.draftFormula}
          onChangeFormula={(next) =>
            setFormulaModal((prev) => ({...prev, draftFormula: next}))
          }
          onClose={() =>
            setFormulaModal((prev) => ({...prev, isOpen: false}))
          }
          onApply={handleApplyFormulaFromBuilder}
        />
      )}

      {formatModal.isOpen && (
        <FormatBottomSheet
          key={formatModal.keyNonce}
          cellLabel={formatCellLabel}
          cellStyle={
            formatTargetRow?.cells[formatModal.columnId]?.style ?? {}
          }
          rowStyle={formatTargetRow?.rowStyle ?? {}}
          initialScope={formatModal.initialScope}
          onClose={() => setFormatModal((prev) => ({...prev, isOpen: false}))}
          onUpdateStyle={handleUpdateStyle}
          onResetStyle={handleResetStyle}
        />
      )}

      {columnModal.isOpen && (
        <ColumnModal
          key={columnModal.keyNonce}
          editingColumn={columnModal.editingColumn}
          canDelete={activeDoc.columns.length > 1}
          onClose={() =>
            setColumnModal((prev) => ({
              ...prev,
              isOpen: false,
              editingColumn: null,
            }))
          }
          onSave={handleSaveColumn}
          onDelete={handleDeleteColumn}
        />
      )}
    </div>
  );
}
