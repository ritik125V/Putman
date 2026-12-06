'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Copy, Check, X, Link2 } from 'lucide-react';
import { extractTinyReference, generateAIAgentPrompt, getCurrentOrigin } from '@/lib/aiAgentImport';

interface AIAgentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AIAgentImportModal({ isOpen, onClose }: AIAgentImportModalProps) {
  const router = useRouter();
  const [copied, setCopied] = useState<boolean>(false);
  const [showPrompt, setShowPrompt] = useState<boolean>(false);
  const [pastedLink, setPastedLink] = useState<string>('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [origin, setOrigin] = useState<string>('');

  useEffect(() => {
    setOrigin(getCurrentOrigin());
  }, [isOpen]);

  if (!isOpen) return null;

  const activeOrigin = origin || getCurrentOrigin();
  const prompt = generateAIAgentPrompt(activeOrigin);

  const handleCopy = () => {
    const freshPrompt = generateAIAgentPrompt(getCurrentOrigin());
    navigator.clipboard.writeText(freshPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    const trimmed = pastedLink.trim();
    if (!trimmed) return;

    const ref = extractTinyReference(trimmed);
    if (ref.type === 'invalid') {
      setLinkError('Please paste a valid Putman Tiny URL (e.g. /i/a7Kp29Qx).');
      return;
    }

    onClose();
    if (ref.type === 'id') {
      router.push(`/i/${encodeURIComponent(ref.value)}`);
    } else if (ref.type === 'token') {
      router.push(`/i/open?t=${encodeURIComponent(ref.value)}`);
    } else {
      router.push(`/workflows/import#data=${encodeURIComponent(ref.value)}`);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 font-sans"
      >
        <motion.div
          initial={{ scale: 0.96, y: 8 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.96, y: 8 }}
          className="bg-neutral-950 p-5 sm:p-6 rounded-2xl max-w-md w-full space-y-4 border border-neutral-800 shadow-2xl max-h-[90vh] overflow-y-auto"
        >
          {/* Minimal Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF6C37]" />
              <h3 className="text-sm font-bold text-white tracking-tight">AI Agent Import</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-500 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-neutral-400 leading-relaxed">
            1. Copy the prompt and give it to your AI agent.{' '}
            2. Click the Tiny URL it returns to import the workflow.
          </p>

          {/* Step 1: Primary Copy Prompt CTA + Optional Expandable Preview */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white font-bold text-xs rounded-lg transition-all cursor-pointer shadow-sm"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Prompt Copied!' : 'Copy AI Agent Prompt'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrompt((v) => !v)}
                className="px-3 py-2.5 bg-[#1a1a1e] hover:bg-[#242429] text-neutral-300 text-xs font-medium rounded-lg transition-colors cursor-pointer shrink-0"
              >
                {showPrompt ? 'Hide' : 'View'}
              </button>
            </div>

            {showPrompt && (
              <pre className="p-3 bg-[#09090b] text-neutral-300 rounded-xl text-[11px] font-mono border border-neutral-800/80 max-h-48 overflow-y-auto whitespace-pre-wrap select-all">
                {prompt}
              </pre>
            )}
          </div>

          {/* Step 2: Tiny URL Input */}
          <form onSubmit={handleManualSubmit} className="space-y-2 pt-3 border-t border-neutral-900">
            <label className="text-[11px] text-neutral-400 flex items-center gap-1.5 font-medium">
              <Link2 className="w-3.5 h-3.5 text-[#FF6C37]" />
              <span>Paste Tiny URL</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder={`${origin || 'http://localhost:3000'}/i/a7Kp29Qx`}
                value={pastedLink}
                onChange={(e) => {
                  setPastedLink(e.target.value);
                  if (linkError) setLinkError(null);
                }}
                className="flex-1 bg-neutral-900 text-white px-3 py-2 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-[#FF6C37]/50 border border-neutral-800"
              />
              <button
                type="submit"
                disabled={!pastedLink.trim()}
                className="px-3.5 py-2 bg-[#1a1a1e] hover:bg-[#242429] disabled:opacity-40 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Open →
              </button>
            </div>
            {linkError && <p className="text-[11px] text-rose-400">{linkError}</p>}
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
