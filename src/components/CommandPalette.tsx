'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  Layers,
  Plus,
  Download,
  Database,
  Palette,
  Save,
  Play,
  Key,
  Globe,
  ScanSearch,
  FileJson,
  Gauge,
  FileText,
  Workflow,
  CornerDownLeft,
  ArrowUpCircle,
} from 'lucide-react';
import { useWorkflowHeader } from '@/core/workflowHeaderContext';
import { useTheme } from '@/core/theme/themeContext';
import { getLocalWorkflows } from '@/lib/workflowLocalStorage';
import { ensureRouteTelemetryListener } from '@/lib/routeTelemetry';

export const OPEN_COMMAND_PALETTE_EVENT = 'putman:open-command-palette';
export const TEST_CURRENT_STEP_EVENT = 'putman:test-current-step';

interface Command {
  id: string;
  group: 'Workflow' | 'Navigate' | 'Open Workflow' | 'Desktop' | 'Theme';
  label: string;
  hint?: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const modKeyLabel = () => (isMac() ? '⌘' : 'Ctrl');

/** Case-insensitive subsequence match ("rwf" matches "Run Workflow"). */
function fuzzyMatch(text: string, query: string): boolean {
  if (!query) return true;
  const t = text.toLowerCase();
  let i = 0;
  for (const ch of query.toLowerCase()) {
    if (ch === ' ') continue;
    i = t.indexOf(ch, i);
    if (i === -1) return false;
    i++;
  }
  return true;
}

/**
 * Global command palette (⌘K / Ctrl+K) plus app-wide shortcuts:
 *   ⌘S save workflow · ⌘↵ test current step · ⌘⇧↵ run whole workflow (editor only).
 * Reuses the same handlers/events as the Navbar, so behaviour is identical to clicking.
 */
export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname() || '';
  const { headerState } = useWorkflowHeader();
  const { availableThemes, themeId, setTheme } = useTheme();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [workflows, setWorkflows] = useState<{ _id: string; name: string; steps?: unknown[] }[]>([]);
  const [desktopInfo, setDesktopInfo] = useState<{ current: string; latest?: string | null; updateAvailable?: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const editorMatch = pathname.match(/^\/workflows\/([^/]+)$/);
  const workflowId = editorMatch && editorMatch[1] !== 'import' ? editorMatch[1] : null;

  // Keep latest header handlers for the global key listener without re-binding it.
  const headerRef = useRef(headerState);
  headerRef.current = headerState;

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, []);

  const emit = (eventName: string) => window.dispatchEvent(new CustomEvent(eventName));

  useEffect(() => {
    ensureRouteTelemetryListener();

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === 'k' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        setOpen((v) => !v);
        return;
      }

      const header = headerRef.current;
      if (!header) return;

      if (key === 's' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        if (!header.saving) header.onSave();
        return;
      }

      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        if (!header.isRunning) header.onRunWorkflow();
        return;
      }

      if (e.key === 'Enter' && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent(TEST_CURRENT_STEP_EVENT));
      }
    };

    const onOpenRequest = () => setOpen(true);

    // Capture phase so editor textareas (smart-Enter / brace handlers) don't also consume the combo.
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenRequest);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    try {
      setWorkflows(getLocalWorkflows() as any);
    } catch {
      setWorkflows([]);
    }
    requestAnimationFrame(() => inputRef.current?.focus());

    // Putman Desktop only: show installed version and whether an update exists
    const desktop = (window as any).putmanDesktop;
    if (desktop?.checkForUpdates) {
      setDesktopInfo((prev) => prev ?? { current: desktop.appVersion });
      desktop
        .getUpdateStatus?.()
        .then((info: any) => info && setDesktopInfo({ current: info.current || desktop.appVersion, latest: info.latest, updateAvailable: info.updateAvailable }))
        .catch(() => {});
    }
  }, [open]);

  const commands = useMemo<Command[]>(() => {
    const mod = modKeyLabel();
    const go = (href: string) => () => router.push(href);
    const list: Command[] = [];

    if (workflowId && headerState) {
      list.push(
        { id: 'save', group: 'Workflow', label: 'Save workflow', shortcut: `${mod} S`, icon: Save, run: headerState.onSave },
        { id: 'run', group: 'Workflow', label: 'Run entire workflow', shortcut: `${mod} ⇧ ↵`, icon: Play, run: headerState.onRunWorkflow },
        { id: 'test-step', group: 'Workflow', label: 'Test current step', shortcut: `${mod} ↵`, icon: CornerDownLeft, run: () => emit(TEST_CURRENT_STEP_EVENT) },
        { id: 'auth', group: 'Workflow', label: 'Insert auth step helpers', hint: 'Google · Supabase · GitHub OAuth', icon: Key, run: () => emit('putman:open-auth-presets') },
        { id: 'base-url', group: 'Workflow', label: 'Bulk base URL override', icon: Globe, run: () => emit('putman:open-base-url') },
        { id: 'scanner', group: 'Workflow', label: 'Scan code for endpoints', hint: 'Express · FastAPI · Django · Spring · Next.js', icon: ScanSearch, run: () => emit('putman:open-scanner') },
        { id: 'export', group: 'Workflow', label: 'Export workflow JSON', icon: FileJson, run: () => emit('putman:export-json') },
        { id: 'scale', group: 'Workflow', label: 'Open scale / load test', icon: Gauge, run: go(`/workflows/${workflowId}/scale-test`) },
        { id: 'report', group: 'Workflow', label: 'Open run report', icon: FileText, run: go(`/workflows/${workflowId}/report`) }
      );
    }

    list.push(
      { id: 'nav-workflows', group: 'Navigate', label: 'All workflows', icon: Layers, run: go('/workflows') },
      { id: 'nav-new', group: 'Navigate', label: 'New workflow', icon: Plus, run: () => (pathname === '/workflows' ? emit('putman:new-workflow') : router.push('/workflows?new=1')) },
      { id: 'nav-import', group: 'Navigate', label: 'Import workflow', hint: 'JSON · Tiny URL', icon: Download, run: go('/workflows/import') },
      { id: 'nav-storage', group: 'Navigate', label: 'Local storage inspector', icon: Database, run: go('/storage') },
      { id: 'nav-profile', group: 'Navigate', label: 'Settings & themes', icon: Palette, run: go('/profile') }
    );

    for (const wf of workflows) {
      if (!wf?._id || wf._id === workflowId) continue;
      list.push({
        id: `wf-${wf._id}`,
        group: 'Open Workflow',
        label: wf.name || 'Untitled workflow',
        hint: `${wf.steps?.length ?? 0} steps`,
        icon: Workflow,
        run: go(`/workflows/${wf._id}`),
      });
    }

    if (desktopInfo) {
      list.push({
        id: 'desktop-updates',
        group: 'Desktop',
        label: desktopInfo.updateAvailable ? `Update available: v${desktopInfo.latest}` : 'Check for updates',
        hint: `installed v${desktopInfo.current}`,
        icon: ArrowUpCircle,
        run: () => (window as any).putmanDesktop?.checkForUpdates?.(),
      });
    }

    for (const t of availableThemes) {
      list.push({
        id: `theme-${t.id}`,
        group: 'Theme',
        label: `Theme: ${t.name}`,
        hint: t.id === themeId ? 'active' : t.type,
        icon: Palette,
        run: () => setTheme(t.id),
      });
    }
    return list;
  }, [workflowId, headerState, workflows, availableThemes, themeId, router, setTheme, pathname, desktopInfo]);

  const filtered = useMemo(
    () => commands.filter((c) => fuzzyMatch(`${c.group} ${c.label} ${c.hint ?? ''}`, query)),
    [commands, query]
  );

  useEffect(() => setActiveIndex(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const execute = (cmd: Command | undefined) => {
    if (!cmd) return;
    close();
    cmd.run();
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      execute(filtered[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  if (!open) return null;

  let lastGroup = '';

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4" role="presentation">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] palette-fade" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative w-full max-w-xl rounded-xl overflow-hidden shadow-2xl palette-pop hairline-ring"
        style={{ backgroundColor: 'var(--color-surface, #121214)' }}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 hairline-b">
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--color-text-muted, #71717a)' }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Type a command, workflow or theme…"
            className="flex-1 bg-transparent border-none outline-none text-sm palette-input"
            style={{ color: 'var(--color-text-primary, #f5f0e8)' }}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={filtered[activeIndex] ? `cmd-${filtered[activeIndex].id}` : undefined}
            spellCheck={false}
            autoComplete="off"
          />
          <kbd className="kbd">esc</kbd>
        </div>

        <div ref={listRef} id="command-palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto py-1.5">
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--color-text-muted, #71717a)' }}>
              No matching commands
            </div>
          )}
          {filtered.map((cmd, index) => {
            const showGroup = cmd.group !== lastGroup;
            lastGroup = cmd.group;
            const active = index === activeIndex;
            const Icon = cmd.icon;
            return (
              <div key={cmd.id}>
                {showGroup && (
                  <div
                    className="px-4 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--color-text-muted, #71717a)' }}
                  >
                    {cmd.group}
                  </div>
                )}
                <div
                  id={`cmd-${cmd.id}`}
                  role="option"
                  aria-selected={active}
                  data-index={index}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => execute(cmd)}
                  className="mx-1.5 px-2.5 py-2 rounded-lg flex items-center gap-3 cursor-pointer text-[13px]"
                  style={{
                    backgroundColor: active ? 'var(--color-surface-active, #222228)' : 'transparent',
                    color: 'var(--color-text-primary, #f5f0e8)',
                  }}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FF6C37]' : ''}`} />
                  <span className="truncate">{cmd.label}</span>
                  {cmd.hint && (
                    <span className="text-[11px] truncate" style={{ color: 'var(--color-text-muted, #71717a)' }}>
                      {cmd.hint}
                    </span>
                  )}
                  {cmd.shortcut && <kbd className="kbd ml-auto">{cmd.shortcut}</kbd>}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="flex items-center gap-4 px-4 py-2 text-[11px] hairline-t"
          style={{ color: 'var(--color-text-muted, #71717a)' }}
        >
          <span className="flex items-center gap-1.5"><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> navigate</span>
          <span className="flex items-center gap-1.5"><kbd className="kbd">↵</kbd> run</span>
          <span className="ml-auto flex items-center gap-1.5"><kbd className="kbd">{modKeyLabel()} K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}
