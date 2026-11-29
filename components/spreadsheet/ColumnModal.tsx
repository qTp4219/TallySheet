'use client';

import React, {useState, useEffect, useRef} from 'react';
import {X, Trash2} from 'lucide-react';
import {ColumnDef} from '@/lib/spreadsheet/types';

interface ColumnModalProps {
  editingColumn: ColumnDef | null; // null means Add Column
  canDelete: boolean;
  onClose: () => void;
  onSave: (name: string, type: 'text' | 'number') => void;
  onDelete?: () => void;
}

export function ColumnModal({
  editingColumn,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: ColumnModalProps) {
  const [name, setName] = useState(editingColumn?.name ?? '');
  const [colType, setColType] = useState<'text' | 'number'>(
    editingColumn?.type ?? 'number'
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed, colType);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-label={editingColumn ? 'Edit column' : 'Add column'}
        className="relative z-10 w-full sm:max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1" />

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              {editingColumn ? 'Edit Column' : 'New Column'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div>
            <label
              htmlFor="column-name-input"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Column name
            </label>
            <input
              id="column-name-input"
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Price, Quantity, Notes"
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
              required
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Default keyboard &amp; input style
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setColType('text')}
                className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${
                  colType === 'text'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Text / Label
              </button>
              <button
                type="button"
                onClick={() => setColType('number')}
                className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${
                  colType === 'number'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Numbers / $
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {editingColumn && canDelete && onDelete ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={onDelete}
                  className="min-h-[44px] px-3 rounded-xl bg-rose-600 text-white text-xs font-medium"
                >
                  Confirm Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] px-3 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={!name.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-sm font-medium"
            >
              {editingColumn ? 'Save Column' : 'Add Column'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
