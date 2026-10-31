'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, CheckSquare, Square } from 'lucide-react';
import { KeyValuePair } from '../../types';

interface ParamsTabProps {
  params: Record<string, string> | KeyValuePair[];
  onChange: (params: Record<string, string>) => void;
  disabled?: boolean;
}

function normalizeToRows(params: Record<string, string> | KeyValuePair[]): KeyValuePair[] {
  if (Array.isArray(params)) {
    return params.length > 0 ? params : [{ key: '', value: '', enabled: true }];
  }
  if (params && typeof params === 'object') {
    const keys = Object.keys(params);
    if (keys.length === 0) return [{ key: '', value: '', enabled: true }];
    return keys.map((k) => ({
      key: k,
      value: String(params[k] || ''),
      enabled: true,
    }));
  }
  return [{ key: '', value: '', enabled: true }];
}

function rowsToRecord(rows: KeyValuePair[]): Record<string, string> {
  const record: Record<string, string> = {};
  for (const r of rows) {
    if (r.enabled !== false && r.key.trim()) {
      record[r.key.trim()] = r.value;
    }
  }
  return record;
}

export function ParamsTab({ params, onChange, disabled }: ParamsTabProps) {
  const [localRows, setLocalRows] = useState<KeyValuePair[]>(() => normalizeToRows(params));
  const isInternalUpdateRef = useRef(false);

  // Sync external params changes (e.g. step switch or external URL edit)
  useEffect(() => {
    if (isInternalUpdateRef.current) {
      isInternalUpdateRef.current = false;
      return;
    }
    setLocalRows(normalizeToRows(params));
  }, [params]);

  const emitChange = (newRows: KeyValuePair[]) => {
    setLocalRows(newRows);
    isInternalUpdateRef.current = true;
    onChange(rowsToRecord(newRows));
  };

  const handleUpdateRow = (index: number, field: 'key' | 'value' | 'enabled', val: any) => {
    const updated = [...localRows];
    updated[index] = { ...updated[index], [field]: val };
    emitChange(updated);
  };

  const handleAddRow = () => {
    setLocalRows([...localRows, { key: '', value: '', enabled: true }]);
  };

  const handleDeleteRow = (index: number) => {
    const updated = localRows.filter((_, i) => i !== index);
    emitChange(updated.length ? updated : [{ key: '', value: '', enabled: true }]);
  };

  const handleClearAll = () => {
    emitChange([{ key: '', value: '', enabled: true }]);
  };

  const hasParams = localRows.some((r) => r.key.trim() !== '' || r.value.trim() !== '');

  return (
    <div className="flex flex-col space-y-2 font-mono text-xs">
      <div className="flex items-center justify-between text-neutral-400 text-[11px] px-1">
        <span>Query Parameters (Appended as <code>?key=value</code>)</span>
        <div className="flex items-center gap-2">
          {hasParams && (
            <button
              type="button"
              onClick={handleClearAll}
              disabled={disabled}
              className="px-2 py-0.5 bg-[#161619] hover:bg-[#202026] text-neutral-400 hover:text-rose-400 text-[10px] font-semibold rounded transition-colors cursor-pointer border-none"
            >
              Clear All
            </button>
          )}
          <button
            type="button"
            onClick={handleAddRow}
            disabled={disabled}
            className="flex items-center gap-1 text-[#FF6C37] hover:text-[#FF8A5C] transition-colors font-sans font-semibold cursor-pointer border-none"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Param</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden bg-[#0d0d10]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-neutral-900/60 text-[11px] text-neutral-400 uppercase font-sans tracking-wider">
              <th className="py-2 px-3 w-10 text-center">Active</th>
              <th className="py-2 px-3 w-1/3">Key</th>
              <th className="py-2 px-3">Value</th>
              <th className="py-2 px-3 w-10 text-center"></th>
            </tr>
          </thead>
          <tbody>
            {localRows.map((row, idx) => (
              <tr key={idx} className="group hover:bg-neutral-900/40 transition-colors">
                <td className="py-1.5 px-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleUpdateRow(idx, 'enabled', row.enabled === false)}
                    disabled={disabled}
                    className="text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer border-none"
                  >
                    {row.enabled !== false ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Square className="w-4 h-4 text-neutral-600" />
                    )}
                  </button>
                </td>
                <td className="py-1.5 px-3">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) => handleUpdateRow(idx, 'key', e.target.value)}
                    disabled={disabled}
                    placeholder="e.g. page"
                    className="w-full bg-transparent text-neutral-200 placeholder-neutral-700 outline-none font-mono text-xs"
                  />
                </td>
                <td className="py-1.5 px-3">
                  <input
                    type="text"
                    value={row.value}
                    onChange={(e) => handleUpdateRow(idx, 'value', e.target.value)}
                    disabled={disabled}
                    placeholder="e.g. 1 or {{pageIndex}}"
                    className="w-full bg-transparent text-amber-300 placeholder-neutral-700 outline-none font-mono text-xs"
                  />
                </td>
                <td className="py-1.5 px-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(idx)}
                    disabled={disabled}
                    className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-red-400 transition-all cursor-pointer border-none"
                    title="Delete param"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
