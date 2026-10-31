'use client';

import React, { useState } from 'react';
import { Sparkles, Check, AlertCircle } from 'lucide-react';
import { JsonCodeEditor } from '@/components/JsonCodeEditor';

interface BodyPayloadTabProps {
  body: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function BodyPayloadTab({ body, onChange, disabled }: BodyPayloadTabProps) {
  const [formatStatus, setFormatStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleBeautify = () => {
    if (!body || !body.trim()) return;
    try {
      const parsed = JSON.parse(body);
      const formatted = JSON.stringify(parsed, null, 2);
      onChange(formatted);
      setFormatStatus('success');
      setTimeout(() => setFormatStatus('idle'), 1500);
    } catch {
      setFormatStatus('error');
      setTimeout(() => setFormatStatus('idle'), 2000);
    }
  };

  const handleInsertExample = () => {
    const example = JSON.stringify({ email: 'user@example.com', token: '{{authToken}}' }, null, 2);
    onChange(example);
  };

  return (
    <div className="flex flex-col h-full space-y-2.5 w-full min-h-0">
      <div className="flex items-center justify-between text-xs px-1 flex-wrap gap-2 shrink-0">
        <div className="flex items-center gap-2 text-neutral-400 font-mono text-[11px]">
          <span className="px-2 py-0.5 bg-[#1a1a1e] text-neutral-300 rounded text-[10px] font-bold">
            JSON (application/json)
          </span>
          <span className="text-neutral-500">
            Supports <span className="text-amber-300">{"{{varName}}"}</span> variables
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBeautify}
            disabled={disabled || !body}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FF6C37]/15 hover:bg-[#FF6C37]/25 text-[#FF8A5C] hover:text-[#FF6C37] text-[11px] font-bold rounded-lg transition-colors cursor-pointer border-none disabled:opacity-40"
            title="Format and prettify JSON payload"
          >
            {formatStatus === 'success' ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400 font-bold">Beautified</span>
              </>
            ) : formatStatus === 'error' ? (
              <>
                <AlertCircle className="w-3 h-3 text-red-400" />
                <span className="text-red-400">Invalid JSON</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3 text-[#FF6C37]" />
                <span>Prettify JSON</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleInsertExample}
            disabled={disabled}
            className="text-neutral-400 hover:text-white text-[11px] cursor-pointer bg-transparent border-none font-sans"
          >
            Insert Example JSON
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[160px] relative rounded-xl overflow-hidden bg-[#0d0d10] flex flex-col request-body-container">
        <JsonCodeEditor
          value={body || ''}
          onChange={onChange}
          minHeight="160px"
          className="w-full h-full flex-1 min-h-[160px]"
          placeholder='{\n  "email": "user@example.com",\n  "token": "{{authToken}}"\n}'
        />
      </div>
    </div>
  );
}
