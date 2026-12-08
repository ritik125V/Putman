'use client';

import { useEffect, useState } from 'react';
import { Laptop, Cloud, Cpu } from 'lucide-react';
import {
  ensureRouteTelemetryListener,
  resolveExecutionChannel,
  type ExecutionChannel,
} from '@/lib/routeTelemetry';

const CHANNEL_META: Record<ExecutionChannel, { label: string; title: string; className: string; Icon: typeof Laptop }> = {
  direct: {
    label: 'Local',
    title: 'Executed directly from your browser — no Putman relay or server involved',
    className: 'text-emerald-400 bg-emerald-500/10',
    Icon: Laptop,
  },
  backend: {
    label: 'Edge',
    title: 'Relayed through the stateless open-source Putman Edge Runner (no persistence)',
    className: 'text-sky-400 bg-sky-500/10',
    Icon: Cloud,
  },
  engine: {
    label: 'Desktop',
    title: 'Executed by the native Putman Desktop Rust engine',
    className: 'text-violet-400 bg-violet-500/10',
    Icon: Cpu,
  },
};

/** Shows where a request was executed: Local (browser loopback), Edge (relay) or Desktop (Rust). */
export function ExecutionRouteBadge({ method, url, refreshKey }: { method?: string; url?: string; refreshKey?: unknown }) {
  const [channel, setChannel] = useState<ExecutionChannel | null>(null);

  useEffect(() => {
    ensureRouteTelemetryListener();
    setChannel(resolveExecutionChannel(method, url));
  }, [method, url, refreshKey]);

  if (!channel) return null;
  const { label, title, className, Icon } = CHANNEL_META[channel];

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold font-mono ${className}`}
      title={title}
    >
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}
