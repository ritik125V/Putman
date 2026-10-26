'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
// import { io, Socket } from 'socket.io-client';
import {
  ArrowLeft,
  Play,
  Plus,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Save,
  FileDown,
  ExternalLink,
  Download,
  Layers,
  Zap,
  Gauge,
  Code,
  Globe,
  Settings,
  Database,
  Cookie,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Terminal,
  Maximize2,
  X,
  FileText,
  Sparkles,
  Link2,
  SlidersHorizontal,
  Key,
  MinusCircle,
  Send,
  Activity,
  ArrowRight,
  Eye,
  Check,
  GitBranch,
  Search,
  Lock,
  Unlock,
  Folder,
  FolderOpen,
  FolderGit2,
  ChevronRight,
  FileCode,
  FileJson,
  CheckSquare,
  Square,
  Upload,
  FolderPlus,
  Laptop,
  History,
  GitCommit,
  Cloud,
  CloudOff,
  Menu,
} from 'lucide-react';
import { extractEndpointsFromCode } from '@/lib/codeParser';
import {
  fetchWorkflowById,
  updateWorkflow,
  testSingleWorkflowStep,
  triggerTestGithubPush,
  fetchGithubRepos,
  fetchGithubBranches,
  autoCreateGithubWebhook,
  fetchGithubRepoFiles,
  scanGithubRepoEndpoints,
  importScannedEndpointsToWorkflow,
  fetchWorkflowRunHistory,
  fetchWebhookLogs,
  fetchGithubAppConfig,
  bindUserGithubInstallationId,
  syncUserGithubStatus,
  getBackendWebhookUrl,
  IWebhookLogItem,
  IScannedEndpoint,
  IGithubRepoItem,
  WorkflowData,
  IWorkflowStepData,
  IWorkflowVariableExtract,
} from '@/lib/api';
// import { openGithubAppInstallPopup } from '@/lib/githubPopup';
const openGithubAppInstallPopup = (_opts: any) => {};
import { ApiResponseDrawer } from '@/components/ApiResponseDrawer';
import { JsonColorViewer } from '@/components/JsonColorViewer';
import { JsonCodeEditor } from '@/components/JsonCodeEditor';
import { AiSpecImportModal } from '@/components/AiSpecImportModal';
import {
  generateWorkflowPDFReport,
  openWorkflowPDFInNewTab,
  IStepTelemetryForPDF,
  IWorkflowRunSummaryForPDF,
} from '@/lib/pdfReportGenerator';
import { saveLocalWorkflow, generateObjectId } from '@/lib/workflowLocalStorage';
import { useWorkflowHeader } from '@/core/workflowHeaderContext';

const API_SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';

export interface FileTreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  size?: number;
  children?: FileTreeNode[];
}

export function buildFileTree(files: { path: string; size?: number }[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];

  for (const file of files) {
    const parts = file.path.split('/');
    let currentLevel = root;
    let currentPath = '';

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLast = i === parts.length - 1;

      let existingNode = currentLevel.find((node) => node.name === part);

      if (!existingNode) {
        existingNode = {
          name: part,
          path: currentPath,
          isFolder: !isLast,
          size: isLast ? file.size : undefined,
          children: isLast ? undefined : [],
        };
        currentLevel.push(existingNode);
      }

      if (!isLast && existingNode.children) {
        currentLevel = existingNode.children;
      }
    }
  }

  const sortTree = (nodes: FileTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isFolder === b.isFolder) {
        return a.name.localeCompare(b.name);
      }
      return a.isFolder ? -1 : 1;
    });
    for (const node of nodes) {
      if (node.children) sortTree(node.children);
    }
  };

  sortTree(root);
  return root;
}

export function getAllChildFilePaths(node: FileTreeNode): string[] {
  if (!node.isFolder) return [node.path];
  const paths: string[] = [];
  if (node.children) {
    for (const child of node.children) {
      paths.push(...getAllChildFilePaths(child));
    }
  }
  return paths;
}

function FileTreeNodeRow({
  node,
  depth = 0,
  selectedFilePaths,
  onToggleFile,
  onToggleFolder,
  searchQuery,
}: {
  node: FileTreeNode;
  depth?: number;
  selectedFilePaths: string[];
  onToggleFile: (path: string) => void;
  onToggleFolder: (node: FileTreeNode) => void;
  searchQuery: string;
}) {
  const [isOpen, setIsOpen] = useState<boolean>(depth < 2);

  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    const allPaths = getAllChildFilePaths(node);
    const matchesAny = allPaths.some((p) => p.toLowerCase().includes(query));
    if (!matchesAny) return null;
  }

  const allChildFiles = getAllChildFilePaths(node);
  const selectedChildCount = allChildFiles.filter((p) => selectedFilePaths.includes(p)).length;
  const isAllChildSelected = allChildFiles.length > 0 && selectedChildCount === allChildFiles.length;
  const isPartiallySelected = selectedChildCount > 0 && selectedChildCount < allChildFiles.length;

  if (node.isFolder) {
    return (
      <div className="select-none font-mono">
        <div
          className={`flex items-center justify-between py-1 px-2 hover:bg-neutral-900 rounded cursor-pointer transition-colors text-xs ${
            selectedChildCount > 0 ? 'text-purple-300 font-bold' : 'text-neutral-300'
          }`}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          onClick={() => setIsOpen(!isOpen)}
        >
          <div className="flex items-center gap-1.5 overflow-hidden">
            <button
              type="button"
              className="p-0 border-none bg-transparent text-neutral-400 hover:text-white"
            >
              {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-neutral-400" /> : <ChevronRight className="w-3.5 h-3.5 text-neutral-500" />}
            </button>

            <input
              type="checkbox"
              checked={isAllChildSelected}
              ref={(input) => {
                if (input) input.indeterminate = isPartiallySelected;
              }}
              onChange={(e) => {
                e.stopPropagation();
                onToggleFolder(node);
              }}
              onClick={(e) => e.stopPropagation()}
              className="rounded border-none accent-purple-600 shrink-0 cursor-pointer"
            />

            {isOpen ? (
              <FolderOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <Folder className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
            )}

            <span className="truncate">{node.name}</span>
          </div>

          <span className="text-[9px] text-neutral-500 shrink-0">
            {selectedChildCount > 0 ? `${selectedChildCount}/${allChildFiles.length}` : `${allChildFiles.length} file(s)`}
          </span>
        </div>

        {isOpen && node.children && (
          <div>
            {node.children.map((child) => (
              <FileTreeNodeRow
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedFilePaths={selectedFilePaths}
                onToggleFile={onToggleFile}
                onToggleFolder={onToggleFolder}
                searchQuery={searchQuery}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const isSelected = selectedFilePaths.includes(node.path);
  const ext = node.name.split('.').pop()?.toLowerCase();

  let IconComponent = FileCode;
  let iconColor = 'text-neutral-400';

  if (ext === 'ts' || ext === 'tsx') {
    iconColor = 'text-blue-400';
  } else if (ext === 'js' || ext === 'jsx') {
    iconColor = 'text-yellow-400';
  } else if (ext === 'py') {
    iconColor = 'text-emerald-400';
  } else if (ext === 'go') {
    iconColor = 'text-cyan-400';
  } else if (ext === 'json' || ext === 'yaml' || ext === 'yml') {
    IconComponent = FileJson;
    iconColor = 'text-[#FF8A5C]';
  }

  return (
    <div
      onClick={() => onToggleFile(node.path)}
      className={`flex items-center justify-between py-1 px-2 rounded cursor-pointer transition-colors text-xs select-none font-mono ${
        isSelected
          ? 'bg-purple-950/70 text-purple-200 font-bold border-l-2 border-purple-500'
          : 'hover:bg-neutral-900 text-neutral-300'
      }`}
      style={{ paddingLeft: `${depth * 14 + 24}px` }}
    >
      <div className="flex items-center gap-2 overflow-hidden">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => {}}
          onClick={(e) => e.stopPropagation()}
          className="rounded border-none accent-purple-600 shrink-0 cursor-pointer"
        />
        <IconComponent className={`w-3.5 h-3.5 ${iconColor} shrink-0`} />
        <span className="truncate">{node.name}</span>
      </div>

      <span className="text-[9px] text-neutral-500 shrink-0">
        {node.size ? `${(node.size / 1024).toFixed(1)} KB` : ''}
      </span>
    </div>
  );
}

export default function WorkflowDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workflowId = params.id as string;
  const { setHeaderState } = useWorkflowHeader();

  const [workflow, setWorkflow] = useState<WorkflowData | null>(null);
  const workflowRef = useRef<WorkflowData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [syncState, setSyncState] = useState<'idle' | 'editing' | 'autosaving' | 'saved' | 'error'>('idle');
  const autoSyncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isFirstMountRef = useRef<boolean>(true);
  const hasLoadedInitialWorkflowRef = useRef<boolean>(false);

  // Keep workflowRef strictly up-to-date with latest state
  useEffect(() => {
    workflowRef.current = workflow;
  }, [workflow]);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'params' | 'headers' | 'body' | 'cookies' | 'variables'>('body');

  // Hamburger Dropdown State
  const [isHamburgerMenuOpen, setIsHamburgerMenuOpen] = useState<boolean>(false);

  // Pre-Flight, Guide & Auth Modal state
  const [isPreflightOpen, setIsPreflightOpen] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isOAuthPopupOpen, setIsOAuthPopupOpen] = useState<boolean>(false);
  const [oauthAppId, setOauthAppId] = useState<string>('84920491-google-oauth.apps.googleusercontent.com');
  const [oauthSelectedAccount, setOauthSelectedAccount] = useState<string | null>(null);
  const [realAuthUrl, setRealAuthUrl] = useState<string>('http://localhost:3000/login');
  const [isSingleTesting, setIsSingleTesting] = useState<boolean>(false);
  const [singleTestResult, setSingleTestResult] = useState<IStepTelemetryForPDF | null>(null);

  // Interactive Live Session Cookie Jar & Variables Map for "Test Step Now"
  const [liveCookieJar, setLiveCookieJar] = useState<Record<string, string>>({});
  const [liveVariablesMap, setLiveVariablesMap] = useState<Record<string, string>>({});

  // Postman Split-Pane Draggable Resizer State
  const [responsePanelHeight, setResponsePanelHeight] = useState<number>(280);
  const [isDraggingResizer, setIsDraggingResizer] = useState<boolean>(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const dragStartYRef = useRef<number>(0);
  const startHeightRef = useRef<number>(280);
  const rafIdRef = useRef<number | null>(null);

  const handleMouseDownResizer = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartYRef.current = e.clientY;
    startHeightRef.current = responsePanelHeight;
    setIsDraggingResizer(true);
  };

  const handleTouchStartResizer = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      dragStartYRef.current = e.touches[0].clientY;
      startHeightRef.current = responsePanelHeight;
      setIsDraggingResizer(true);
    }
  };

  useEffect(() => {
    const handleMove = (clientY: number) => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        const deltaY = clientY - dragStartYRef.current;
        const newHeight = startHeightRef.current - deltaY;
        const minH = 100;
        const totalContainerH = workspaceRef.current ? workspaceRef.current.clientHeight : 700;
        const maxH = Math.max(150, totalContainerH - 180);
        const clampedHeight = Math.max(minH, Math.min(maxH, newHeight));
        setResponsePanelHeight(clampedHeight);
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingResizer) {
        handleMove(e.clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isDraggingResizer && e.touches.length > 0) {
        handleMove(e.touches[0].clientY);
      }
    };

    const handleStopDrag = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      setIsDraggingResizer(false);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    if (isDraggingResizer) {
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'row-resize';
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('mouseup', handleStopDrag);
      window.addEventListener('touchmove', handleTouchMove, { passive: true });
      window.addEventListener('touchend', handleStopDrag);
    }

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleStopDrag);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleStopDrag);
    };
  }, [isDraggingResizer]);

  // GitHub Webhook Auto-Trigger & Control Center State
  const [isGithubModalOpen, setIsGithubModalOpen] = useState<boolean>(false);
  const [githubModalTab, setGithubModalTab] = useState<'config' | 'simulation' | 'scanner' | 'history'>('config');
  const [githubEnabled, setGithubEnabled] = useState<boolean>(false);
  const [githubRepo, setGithubRepo] = useState<string>('');
  const [githubBranch, setGithubBranch] = useState<string>('main');
  const [githubSecretToken, setGithubSecretToken] = useState<string>('');
  const [notificationEmail, setNotificationEmail] = useState<string>('');
  const [isSimulatingPush, setIsSimulatingPush] = useState<boolean>(false);
  const [pushSimResult, setPushSimResult] = useState<string | null>(null);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState<boolean>(false);

  // Instantly persist workflow state to LocalStorage and React state synchronously
  const persistWorkflowState = (updatedWf: WorkflowData) => {
    const saved = saveLocalWorkflow(updatedWf);
    workflowRef.current = saved;
    setWorkflow(saved);
    setSyncState('saved');
    if (autoSyncTimeoutRef.current) {
      clearTimeout(autoSyncTimeoutRef.current);
    }
    autoSyncTimeoutRef.current = setTimeout(() => {
      setSyncState('idle');
    }, 1500);
  };

  // Instantly persist any changes in workflow / settings to LocalStorage without delay
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    if (!hasLoadedInitialWorkflowRef.current || !workflow || loading) return;

    try {
      const merged: WorkflowData = {
        ...workflow,
        githubEnabled,
        githubRepo,
        githubBranch,
        notificationEmail,
      };
      workflowRef.current = merged;
      saveLocalWorkflow(merged);
      setSyncState('saved');
      if (autoSyncTimeoutRef.current) {
        clearTimeout(autoSyncTimeoutRef.current);
      }
      autoSyncTimeoutRef.current = setTimeout(() => {
        setSyncState('idle');
      }, 1500);
    } catch (err) {
      console.error('Instant local storage sync error:', err);
      setSyncState('error');
    }
  }, [workflow, githubEnabled, githubRepo, githubBranch, notificationEmail, loading]);

  const handleSaveWorkflow = async () => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf) return;
    if (autoSyncTimeoutRef.current) {
      clearTimeout(autoSyncTimeoutRef.current);
    }
    try {
      setSaving(true);
      setSyncState('autosaving');
      const updated = saveLocalWorkflow({
        ...currentWf,
        githubEnabled,
        githubRepo,
        githubBranch,
        notificationEmail,
      });
      workflowRef.current = updated;
      setWorkflow(updated);
      setSyncState('saved');
      setTimeout(() => {
        setSyncState('idle');
      }, 1500);
    } catch (err) {
      console.error('Failed to save workflow:', err);
      setSyncState('error');
    } finally {
      setSaving(false);
    }
  };

  // GitHub Repo Fetcher & Auto-Webhook State
  const [githubUserOrToken, setGithubUserOrToken] = useState<string>('');
  const [fetchedRepos, setFetchedRepos] = useState<IGithubRepoItem[]>([]);
  const [repoSearchQuery, setRepoSearchQuery] = useState<string>('');
  const [isFetchingRepos, setIsFetchingRepos] = useState<boolean>(false);
  const [repoFetchError, setRepoFetchError] = useState<string | null>(null);
  const [availableBranches, setAvailableBranches] = useState<string[]>(['main', 'master', 'dev', 'staging']);
  const [isLoadingBranches, setIsLoadingBranches] = useState<boolean>(false);
  const [isCreatingAutoWebhook, setIsCreatingAutoWebhook] = useState<boolean>(false);
  const [autoWebhookMsg, setAutoWebhookMsg] = useState<string | null>(null);

  // Endpoint Scanner Modal State
  const [isScannerModalOpen, setIsScannerModalOpen] = useState<boolean>(false);
  const [scannerRepoFullName, setScannerRepoFullName] = useState<string>('');
  const [scannerToken, setScannerToken] = useState<string>('');
  const [scannerBranch, setScannerBranch] = useState<string>('main');
  const [scannerScanMode, setScannerScanMode] = useState<'all' | 'select'>('all');
  const [isFetchingFiles, setIsFetchingFiles] = useState<boolean>(false);
  const [repoFilesList, setRepoFilesList] = useState<{ path: string; size?: number }[]>([]);
  const [fileSearchQuery, setFileSearchQuery] = useState<string>('');
  const [selectedFilePaths, setSelectedFilePaths] = useState<string[]>([]);
  const [isScanningEndpoints, setIsScanningEndpoints] = useState<boolean>(false);
  const [scannedEndpoints, setScannedEndpoints] = useState<IScannedEndpoint[]>([]);
  const [selectedEndpointIndexes, setSelectedEndpointIndexes] = useState<number[]>([]);
  const [baseUrlForImport, setBaseUrlForImport] = useState<string>('http://localhost:5000');
  const [replaceExistingSteps, setReplaceExistingSteps] = useState<boolean>(false);
  const [isImportingSteps, setIsImportingSteps] = useState<boolean>(false);
  const [scannerStatusMsg, setScannerStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [scannerSourceTab, setScannerSourceTab] = useState<'github' | 'local'>('github');
  // AI Spec & Autocomplete Dropdown State
  const [isAiSpecModalOpen, setIsAiSpecModalOpen] = useState<boolean>(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isUrlDropdownOpen, setIsUrlDropdownOpen] = useState<boolean>(false);
  // Bulk Base URL Override State (Frontend Only)
  const [globalBaseUrl, setGlobalBaseUrl] = useState<string>('http://localhost:5000');
  const [isBaseUrlPopoverOpen, setIsBaseUrlPopoverOpen] = useState<boolean>(false);

  // Run History Drawer State
  const [isRunHistoryOpen, setIsRunHistoryOpen] = useState<boolean>(false);
  const [pastRuns, setPastRuns] = useState<any[]>([]);
  const [loadingPastRuns, setLoadingPastRuns] = useState<boolean>(false);
  const [rawWebhookLogs, setRawWebhookLogs] = useState<IWebhookLogItem[]>([]);
  const [loadingRawWebhookLogs, setLoadingRawWebhookLogs] = useState<boolean>(false);

  const loadPastRuns = async () => {
    try {
      setLoadingPastRuns(true);
      const res = await fetchWorkflowRunHistory(workflowId, 30);
      setPastRuns(res.runs || []);
    } catch (err) {
      console.error('Failed to load workflow run history:', err);
    } finally {
      setLoadingPastRuns(false);
    }
  };

  const loadRawWebhookLogs = async () => {
    try {
      setLoadingRawWebhookLogs(true);
      const res = await fetchWebhookLogs();
      setRawWebhookLogs(res.logs || []);
    } catch (err) {
      console.error('Failed to load raw webhook logs:', err);
    } finally {
      setLoadingRawWebhookLogs(false);
    }
  };

  const [githubAppConfig, setGithubAppConfig] = useState<{ appName: string; installUrl: string; enabled: boolean } | null>(null);
  const [showAdvancedGithubConfig, setShowAdvancedGithubConfig] = useState<boolean>(false);

  const loadGithubAppConfig = async () => {
    try {
      const res = await fetchGithubAppConfig();
      setGithubAppConfig(res);
    } catch (err) {
      console.error('Failed to load GitHub App config:', err);
    }
  };

  const handleOpenGithubModal = () => {
    setIsGithubModalOpen(true);
    loadPastRuns();
    loadRawWebhookLogs();
    loadGithubAppConfig();
  };

  const handleOpenHistory = () => {
    setIsRunHistoryOpen(true);
    loadPastRuns();
  };

  const handleLocalFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      setIsScanningEndpoints(true);
      setScannerStatusMsg(null);

      const allEndpoints: IScannedEndpoint[] = [];
      const fileList: { path: string; size?: number }[] = [];
      const filePaths: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const relativePath = (file as any).webkitRelativePath || file.name;
        const p = relativePath.toLowerCase();

        if (
          !p.endsWith('.ts') &&
          !p.endsWith('.js') &&
          !p.endsWith('.py') &&
          !p.endsWith('.go') &&
          !p.endsWith('.json') &&
          !p.endsWith('.yaml') &&
          !p.endsWith('.yml') &&
          !p.endsWith('.jsx') &&
          !p.endsWith('.tsx')
        ) {
          continue;
        }

        if (p.includes('node_modules') || p.includes('.git/') || p.includes('dist/') || p.includes('build/')) {
          continue;
        }

        fileList.push({ path: relativePath, size: file.size });
        filePaths.push(relativePath);

        try {
          const content = await file.text();
          if (content) {
            const found = extractEndpointsFromCode(content, relativePath);
            allEndpoints.push(...found);
          }
        } catch (readErr) {
          console.error(`Error reading local file ${relativePath}:`, readErr);
        }
      }

      setRepoFilesList(fileList);
      setSelectedFilePaths(filePaths);
      setScannedEndpoints(allEndpoints);
      setSelectedEndpointIndexes(allEndpoints.map((_, idx) => idx));

      if (allEndpoints.length === 0) {
        setScannerStatusMsg({
          type: 'error',
          text: `Processed ${fileList.length} local code file(s), but no API route definitions were detected. Ensure you select Express, Next.js, FastAPI, Go, or OpenAPI spec files.`,
        });
      } else {
        setScannerStatusMsg({
          type: 'success',
          text: `Successfully scanned ${fileList.length} local file(s) and detected ${allEndpoints.length} endpoint(s)!`,
        });
        setBaseUrlForImport('http://localhost:3000');
      }
    } catch (err: any) {
      console.error('Failed to scan local files:', err);
      setScannerStatusMsg({ type: 'error', text: err?.message || 'Failed to scan local machine files' });
    } finally {
      setIsScanningEndpoints(false);
    }
  };

  const handleImportAiSpec = (parsed: any) => {
    if (!workflow || !parsed.steps || parsed.steps.length === 0) return;

    const updatedSteps = [...parsed.steps];
    setWorkflow({
      ...workflow,
      name: parsed.workflowName && parsed.workflowName !== 'AI Generated API Workflow' ? parsed.workflowName : workflow.name,
      steps: updatedSteps,
    });
    setActiveStepIndex(0);

    if (parsed.suggestions && parsed.suggestions.length > 0) {
      setAiSuggestions(parsed.suggestions);
    }

    const endpointsFromSpec: IScannedEndpoint[] = parsed.steps.map((s: any) => ({
      method: s.method,
      path: s.url.replace(/^https?:\/\/[^\/]+/, '') || s.url,
      sourceFile: 'AI Spec (wakeup_spec.md)',
      line: 1,
      framework: 'AI Spec',
      suggestedBody: s.bodyPayload,
      expectedStatus: s.expectedStatusCode || 200,
    }));
    setScannedEndpoints((prev) => [...endpointsFromSpec, ...prev]);
  };

  const handleApplyBulkBaseUrl = () => {
    if (!workflow || !globalBaseUrl.trim()) return;

    const cleanBase = globalBaseUrl.trim().replace(/\/$/, '');
    const updatedSteps = workflow.steps.map((step) => {
      let rawUrl = (step.url || '').trim();

      // Cleanly strip any existing origin or host template (http://..., https://..., {{baseUrl}}, {{host}})
      let pathOnly = rawUrl
        .replace(/^https?:\/\/[^\/]+/, '')
        .replace(/^\{\{\s*[\w.-]+\s*\}\}/, '');

      if (!pathOnly.startsWith('/')) {
        pathOnly = '/' + pathOnly;
      }

      const newUrl = `${cleanBase}${pathOnly}`;
      return { ...step, url: newUrl };
    });

    setWorkflow({ ...workflow, steps: updatedSteps });
    setIsBaseUrlPopoverOpen(false);
  };

  const handleOpenScanner = () => {
    const repo = workflow?.githubRepo || scannerRepoFullName || '';
    const branch = workflow?.githubBranch || scannerBranch || 'main';
    const tok = workflow?.githubSecretToken || (githubUserOrToken && (githubUserOrToken.startsWith('ghp_') || githubUserOrToken.startsWith('github_pat_')) ? githubUserOrToken : scannerToken);

    setScannerRepoFullName(repo);
    setScannerBranch(branch);
    setScannerToken(tok);
    setIsScannerModalOpen(true);

    if (repo) {
      handleFetchRepoFiles(repo, tok, branch);
    }
  };

  const handleToggleFile = (path: string) => {
    setSelectedFilePaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleToggleFolder = (folderNode: FileTreeNode) => {
    const childPaths = getAllChildFilePaths(folderNode);
    const allSelected = childPaths.every((p) => selectedFilePaths.includes(p));

    if (allSelected) {
      setSelectedFilePaths((prev) => prev.filter((p) => !childPaths.includes(p)));
    } else {
      setSelectedFilePaths((prev) => Array.from(new Set([...prev, ...childPaths])));
    }
  };

  const handleFetchRepoFiles = async (overrideRepo?: string, overrideToken?: string, overrideBranch?: string) => {
    const targetRepo = (overrideRepo !== undefined ? overrideRepo : scannerRepoFullName).trim();
    const targetToken = (overrideToken !== undefined ? overrideToken : scannerToken).trim();
    const targetBranch = (overrideBranch !== undefined ? overrideBranch : scannerBranch).trim() || 'main';

    if (!targetRepo) {
      setScannerStatusMsg({ type: 'error', text: 'Please enter a GitHub repository name (owner/repo)' });
      return;
    }
    try {
      setIsFetchingFiles(true);
      setScannerStatusMsg(null);
      const res = await fetchGithubRepoFiles({
        repoFullName: targetRepo,
        token: targetToken || undefined,
        branch: targetBranch,
      });
      setRepoFilesList(res.files || []);
      setScannerStatusMsg({ type: 'success', text: `Fetched ${res.count} candidate code files from repository.` });
    } catch (err: any) {
      console.error('Failed to fetch repo files:', err);
      setScannerStatusMsg({ type: 'error', text: err?.response?.data?.error || err.message || 'Failed to list repo files' });
    } finally {
      setIsFetchingFiles(false);
    }
  };

  const handleRunEndpointScanner = async () => {
    if (!scannerRepoFullName.trim()) {
      setScannerStatusMsg({ type: 'error', text: 'Please enter a GitHub repository name (owner/repo)' });
      return;
    }
    try {
      setIsScanningEndpoints(true);
      setScannerStatusMsg(null);
      const targetFiles = scannerScanMode === 'select' && selectedFilePaths.length > 0 ? selectedFilePaths : undefined;
      const res = await scanGithubRepoEndpoints({
        repoFullName: scannerRepoFullName,
        token: scannerToken.trim() || undefined,
        targetFiles,
        branch: scannerBranch || 'main',
      });
      setScannedEndpoints(res.endpoints || []);
      setSelectedEndpointIndexes((res.endpoints || []).map((_, i) => i));
      if (res.endpoints.length === 0) {
        setScannerStatusMsg({ type: 'error', text: 'No API endpoints detected in the scanned files. Try selecting specific files or OpenAPI spec.' });
      } else {
        setScannerStatusMsg({ type: 'success', text: `Successfully scanned and found ${res.count} endpoint(s)!` });
      }
    } catch (err: any) {
      console.error('Failed to scan endpoints:', err);
      setScannerStatusMsg({ type: 'error', text: err?.response?.data?.error || err.message || 'Failed to scan endpoints' });
    } finally {
      setIsScanningEndpoints(false);
    }
  };

  const handleImportSelectedEndpoints = async () => {
    if (selectedEndpointIndexes.length === 0) {
      setScannerStatusMsg({ type: 'error', text: 'Please select at least one endpoint to import' });
      return;
    }
    try {
      setIsImportingSteps(true);
      setScannerStatusMsg(null);
      const selectedEndpoints = selectedEndpointIndexes.map((i) => scannedEndpoints[i]);
      const res = await importScannedEndpointsToWorkflow(workflowId, {
        endpoints: selectedEndpoints,
        baseUrl: baseUrlForImport,
        replaceExisting: replaceExistingSteps,
      });
      setWorkflow(res.workflow);
      setScannerStatusMsg({ type: 'success', text: `Successfully imported ${res.importedCount} step(s) into workflow!` });
      setTimeout(() => {
        setIsScannerModalOpen(false);
      }, 1200);
    } catch (err: any) {
      console.error('Failed to import endpoints:', err);
      setScannerStatusMsg({ type: 'error', text: err?.response?.data?.error || err.message || 'Failed to import endpoints' });
    } finally {
      setIsImportingSteps(false);
    }
  };

  const handleFetchGithubRepos = async (customQuery?: string) => {
    try {
      setIsFetchingRepos(true);
      setRepoFetchError(null);
      const queryVal = customQuery !== undefined ? customQuery : githubUserOrToken;
      const cleanVal = queryVal.trim();
      const isToken =
        cleanVal.startsWith('ghp_') ||
        cleanVal.startsWith('github_pat_') ||
        cleanVal.length > 25;

      const params = cleanVal
        ? isToken
          ? { token: cleanVal }
          : { username: cleanVal }
        : {};

      const res = await fetchGithubRepos(params);
      setFetchedRepos(res.repos || []);
      if ((res.repos || []).length === 0) {
        setRepoFetchError('No repositories found for this account/token');
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setRepoFetchError(err.message);
      } else {
        setRepoFetchError('Failed to fetch repositories from GitHub');
      }
    } finally {
      setIsFetchingRepos(false);
    }
  };

  const handleSelectRepoAndFetchBranches = async (repo: IGithubRepoItem) => {
    setGithubRepo(repo.full_name);
    const targetBranch = repo.default_branch || 'main';
    setGithubBranch(targetBranch);
    setGithubEnabled(true);

    setIsLoadingBranches(true);
    try {
      const res = await fetchGithubBranches({ repo: repo.full_name, token: githubUserOrToken.trim() });
      if (res.branches && res.branches.length > 0) {
        const branchNames = res.branches.map((b) => b.name);
        if (!branchNames.includes(targetBranch)) {
          branchNames.unshift(targetBranch);
        }
        setAvailableBranches(branchNames);
      } else {
        setAvailableBranches([targetBranch, 'main', 'master', 'dev', 'staging']);
      }
    } catch (err) {
      console.error('Failed to fetch branches:', err);
      setAvailableBranches([targetBranch, 'main', 'master', 'dev', 'staging']);
    } finally {
      setIsLoadingBranches(false);
    }
  };

  useEffect(() => {
    if (isGithubModalOpen) {
      if (fetchedRepos.length === 0) {
        handleFetchGithubRepos();
      }
      if (githubRepo) {
        fetchGithubBranches({ repo: githubRepo, token: githubUserOrToken.trim() })
          .then((res) => {
            if (res.branches && res.branches.length > 0) {
              const branchNames = res.branches.map((b) => b.name);
              const target = githubBranch || 'main';
              if (!branchNames.includes(target)) {
                branchNames.unshift(target);
              }
              setAvailableBranches(branchNames);
            }
          })
          .catch(() => {});
      }
    }
  }, [isGithubModalOpen]);

  const handleAutoCreateWebhookOnGitHub = async () => {
    if (!githubRepo || !githubUserOrToken) {
      setAutoWebhookMsg('❌ Select a repository and enter a GitHub Access Token first');
      return;
    }
    const webhookUrl = getBackendWebhookUrl(githubSecretToken || workflow?.githubSecretToken || '');
    try {
      setIsCreatingAutoWebhook(true);
      setAutoWebhookMsg(null);
      const res = await autoCreateGithubWebhook({
        repoFullName: githubRepo,
        token: githubUserOrToken.trim(),
        webhookUrl,
      });
      setAutoWebhookMsg(`🎉 ${res.message}`);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setAutoWebhookMsg(`❌ ${err.message}`);
      } else {
        setAutoWebhookMsg('❌ Failed to auto-create webhook');
      }
    } finally {
      setIsCreatingAutoWebhook(false);
    }
  };

  // Listen for real OAuth Popup Callback redirects (via postMessage from oauth-callback)
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'WAKEUP_OAUTH_SUCCESS') {
        const { payload, token, email } = event.data;
        const capturedToken = token || payload.token || payload.access_token || payload.id_token || 'captured_oauth_token';
        const capturedEmail = email || payload.email || 'user@example.com';

        setOauthSelectedAccount(capturedEmail);

        if (workflow && workflow.steps[activeStepIndex]) {
          const targetStep = workflow.steps[activeStepIndex];
          const updatedBody = JSON.stringify(
            {
              email: capturedEmail,
              provider: 'google',
              token: capturedToken,
              callbackParams: payload,
            },
            null,
            2
          );

          updateCurrentStep({
            bodyPayload: updatedBody,
            extractVariables: [
              ...(targetStep.extractVariables || []).filter((v) => v.varName !== 'authToken'),
              { jsonPath: 'token', varName: 'authToken' },
            ],
          });
        }

        setTimeout(() => {
          setIsOAuthPopupOpen(false);
        }, 1200);
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [workflow, activeStepIndex]);

  // Real-time Socket.IO Telemetry Execution state
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [showConsole, setShowConsole] = useState<boolean>(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [stepLogs, setStepLogs] = useState<IStepTelemetryForPDF[]>([]);
  const [executionSummary, setExecutionSummary] = useState<IWorkflowRunSummaryForPDF | null>(null);
  const socketRef = useRef<any>(null);

  const loadWorkflow = async () => {
    try {
      setLoading(true);
      const res = await fetchWorkflowById(workflowId);
      workflowRef.current = res.workflow;
      setWorkflow(res.workflow);
      setGithubEnabled(res.workflow.githubEnabled || false);
      setGithubRepo(res.workflow.githubRepo || '');
      setGithubBranch(res.workflow.githubBranch || 'main');
      setGithubSecretToken(res.workflow.githubSecretToken || '');
      setNotificationEmail(res.workflow.notificationEmail || '');
      hasLoadedInitialWorkflowRef.current = true;
    } catch (err) {
      console.error('Failed to load workflow:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (workflowId) {
      loadWorkflow();
    }
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('github_app_connected') === 'true') {
        setIsGithubModalOpen(true);
        loadPastRuns();
        loadRawWebhookLogs();
        loadGithubAppConfig();
      }
    }
  }, [workflowId]);

  // Socket.IO backend connection commented out (Putman runs local / centralized worker)
  /*
  useEffect(() => {
    const socket = io(API_SOCKET_URL);
    socketRef.current = socket;

    socket.emit('join:workflow', workflowId);

    socket.on('workflow:started', () => {
      setIsRunning(true);
      setShowConsole(true);
      setIsReportModalOpen(false);
      setStepLogs([]);
      setExecutionSummary(null);
    });

    socket.on('workflow:step_completed', (telemetry: IStepTelemetryForPDF) => {
      setStepLogs((prev) => [...prev, telemetry]);
    });

    socket.on('workflow:finished', (finalData) => {
      setIsRunning(false);
      const pdfSummary: IWorkflowRunSummaryForPDF = {
        workflowName: workflow?.name || 'API Workflow',
        startedAt: new Date(Date.now() - (finalData.totalTimeMs || 0)).toISOString(),
        finishedAt: finalData.finishedAt,
        totalTimeMs: finalData.totalTimeMs,
        totalSteps: finalData.totalSteps,
        successSteps: finalData.successSteps,
        failedSteps: finalData.failedSteps,
        overallStatus: finalData.overallStatus,
        steps: finalData.logs || [],
      };
      setExecutionSummary(pdfSummary);
    });

    return () => {
      socket.disconnect();
    };
  }, [workflowId, workflow?.name]);
  */



  const [githubInstallationIdInput, setGithubInstallationIdInput] = useState<string>('');

  const handleSaveGithubSettings = async () => {
    if (!workflow) return;
    try {
      setSaving(true);
      const finalInstallationId = (githubInstallationIdInput || workflow.githubInstallationId || '').trim();
      const res = await updateWorkflow(workflow._id, {
        githubEnabled,
        githubRepo,
        githubBranch,
        githubInstallationId: finalInstallationId,
        githubAppConnected: Boolean(finalInstallationId) || workflow.githubAppConnected,
        notificationEmail,
      });
      setWorkflow(res.workflow);
      setIsGithubModalOpen(false);
    } catch (err) {
      console.error('Failed to save GitHub settings:', err);
    } finally {
      setSaving(false);
    }
  };


  const handleSimulateGitPush = async () => {
    if (!workflow) return;
    try {
      setIsSimulatingPush(true);
      setPushSimResult(null);
      const res = await triggerTestGithubPush(workflow._id);
      setPushSimResult(`✅ ${res.message}! ${res.triggeredBy}`);
      loadWorkflow();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setPushSimResult(`❌ Failed: ${err.message}`);
      } else {
        setPushSimResult('❌ Failed to simulate push event');
      }
    } finally {
      setIsSimulatingPush(false);
    }
  };

  const handleOpenPreflight = () => {
    setIsPreflightOpen(true);
  };

  const handleStartWorkflowRun = async () => {
    if (workflow) {
      saveLocalWorkflow(workflow);
    }
    await handleSaveWorkflow();
    setIsPreflightOpen(false);
    router.push(`/workflows/${workflowId}/report`);
  };

  // Format / Prettify JSON Body Payload
  const handlePrettifyJson = () => {
    if (!workflow || !workflow.steps[activeStepIndex]) return;
    const currentStep = workflow.steps[activeStepIndex];
    let raw = currentStep.bodyPayload || '';
    if (!raw.trim()) return;
    try {
      if (raw.includes('\\n')) {
        raw = raw.replace(/\\n/g, '\n').replace(/\\"/g, '"');
      }
      const parsed = JSON.parse(raw);
      updateCurrentStep({ bodyPayload: JSON.stringify(parsed, null, 2) });
    } catch (e) {
      const unescaped = raw.replace(/\\n/g, '\n').replace(/\\"/g, '"');
      updateCurrentStep({ bodyPayload: unescaped });
    }
  };

  // Smart brace auto-closing, indenting, and formatting for Request Body JSON editor
  const handleBodyKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const { selectionStart, selectionEnd, value } = textarea;
    const isSelected = selectionStart !== selectionEnd;

    // 1. Auto-close pairs & wrap selection
    const pairs: Record<string, string> = {
      '{': '}',
      '[': ']',
      '"': '"',
      '(': ')',
    };

    if (pairs[e.key]) {
      const openChar = e.key;
      const closeChar = pairs[openChar];

      if (isSelected) {
        e.preventDefault();
        const selectedText = value.substring(selectionStart, selectionEnd);
        const replacement = openChar + selectedText + closeChar;
        const newValue = value.substring(0, selectionStart) + replacement + value.substring(selectionEnd);
        updateCurrentStep({ bodyPayload: newValue });
        requestAnimationFrame(() => {
          textarea.selectionStart = selectionStart + 1;
          textarea.selectionEnd = selectionEnd + 1;
        });
        return;
      }

      // If typing closing quote right before a quote, step over
      if (openChar === '"' && value[selectionStart] === '"') {
        e.preventDefault();
        textarea.selectionStart = selectionStart + 1;
        textarea.selectionEnd = selectionStart + 1;
        return;
      }

      e.preventDefault();
      const newValue = value.substring(0, selectionStart) + openChar + closeChar + value.substring(selectionEnd);
      updateCurrentStep({ bodyPayload: newValue });
      requestAnimationFrame(() => {
        textarea.selectionStart = selectionStart + 1;
        textarea.selectionEnd = selectionStart + 1;
      });
      return;
    }

    // 2. Step over closing brace/bracket
    if ((e.key === '}' || e.key === ']' || e.key === ')') && !isSelected && value[selectionStart] === e.key) {
      e.preventDefault();
      textarea.selectionStart = selectionStart + 1;
      textarea.selectionEnd = selectionStart + 1;
      return;
    }

    // 3. Smart Enter between braces: {|} -> {\n  |\n}
    if (e.key === 'Enter') {
      const charBefore = value[selectionStart - 1];
      const charAfter = value[selectionStart];

      // Find indentation of current line
      const lastNewline = value.lastIndexOf('\n', selectionStart - 1);
      const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
      const currentLine = value.substring(lineStart, selectionStart);
      const indentMatch = currentLine.match(/^\s*/);
      const currentIndent = indentMatch ? indentMatch[0] : '';

      if ((charBefore === '{' && charAfter === '}') || (charBefore === '[' && charAfter === ']')) {
        e.preventDefault();
        const innerIndent = currentIndent + '  ';
        const replacement = `\n${innerIndent}\n${currentIndent}`;
        const newValue = value.substring(0, selectionStart) + replacement + value.substring(selectionEnd);
        updateCurrentStep({ bodyPayload: newValue });
        requestAnimationFrame(() => {
          const targetPos = selectionStart + 1 + innerIndent.length;
          textarea.selectionStart = targetPos;
          textarea.selectionEnd = targetPos;
        });
        return;
      }

      // Preserve indentation on regular Enter
      if (currentIndent.length > 0) {
        e.preventDefault();
        const extraIndent = (charBefore === '{' || charBefore === '[') ? '  ' : '';
        const indent = currentIndent + extraIndent;
        const newValue = value.substring(0, selectionStart) + '\n' + indent + value.substring(selectionEnd);
        updateCurrentStep({ bodyPayload: newValue });
        requestAnimationFrame(() => {
          const targetPos = selectionStart + 1 + indent.length;
          textarea.selectionStart = targetPos;
          textarea.selectionEnd = targetPos;
        });
        return;
      }
    }

    // 4. Tab key: 2 spaces indentation / outdentation
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const lastNewline = value.lastIndexOf('\n', selectionStart - 1);
        const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
        if (value.substring(lineStart, lineStart + 2) === '  ') {
          const newValue = value.substring(0, lineStart) + value.substring(lineStart + 2);
          updateCurrentStep({ bodyPayload: newValue });
          requestAnimationFrame(() => {
            textarea.selectionStart = Math.max(lineStart, selectionStart - 2);
            textarea.selectionEnd = Math.max(lineStart, selectionEnd - 2);
          });
        }
      } else {
        const newValue = value.substring(0, selectionStart) + '  ' + value.substring(selectionEnd);
        updateCurrentStep({ bodyPayload: newValue });
        requestAnimationFrame(() => {
          textarea.selectionStart = selectionStart + 2;
          textarea.selectionEnd = selectionStart + 2;
        });
      }
      return;
    }

    // 5. Backspace pair deletion
    if (e.key === 'Backspace' && !isSelected && selectionStart > 0) {
      const charBefore = value[selectionStart - 1];
      const charAfter = value[selectionStart];
      if (
        (charBefore === '{' && charAfter === '}') ||
        (charBefore === '[' && charAfter === ']') ||
        (charBefore === '"' && charAfter === '"') ||
        (charBefore === '(' && charAfter === ')')
      ) {
        e.preventDefault();
        const newValue = value.substring(0, selectionStart - 1) + value.substring(selectionStart + 1);
        updateCurrentStep({ bodyPayload: newValue });
        requestAnimationFrame(() => {
          textarea.selectionStart = selectionStart - 1;
          textarea.selectionEnd = selectionStart - 1;
        });
        return;
      }
    }
  };

  // Test Single Step Independently (Carrying Cookies & Variables across tests)
  const handleTestSingleStep = async () => {
    if (!workflow || !workflow.steps[activeStepIndex]) return;
    try {
      setIsSingleTesting(true);
      setSingleTestResult(null);
      const targetStep = workflow.steps[activeStepIndex];
      const result = await testSingleWorkflowStep(targetStep, liveVariablesMap, liveCookieJar);
      setSingleTestResult(result);

      // Persist captured cookies & variables across interactive single-step testing sessions
      if (result.capturedCookies && Object.keys(result.capturedCookies).length > 0) {
        setLiveCookieJar((prev) => ({ ...prev, ...result.capturedCookies }));
      }
      if (result.extractedVars && Object.keys(result.extractedVars).length > 0) {
        setLiveVariablesMap((prev) => ({ ...prev, ...result.extractedVars }));
      }
    } catch (err) {
      console.error('Failed to test single step:', err);
    } finally {
      setIsSingleTesting(false);
    }
  };

  const handleExportWorkflowJSON = () => {
    if (!workflow) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(workflow, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Workflow_${workflow.name.replace(/\s+/g, '_')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleAddStep = () => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf) return;
    
    const hasPreviousCookieCapture = currentWf.steps.some((s) => s.captureCookies !== false);

    const newApiId = generateObjectId();
    const newStep: IWorkflowStepData = {
      apiId: newApiId,
      stepId: newApiId,
      name: `Step ${currentWf.steps.length + 1}: New Request`,
      url: 'https://httpbin.org/get',
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      queryParams: {},
      bodyPayload: '',
      expectedStatusCode: 200,
      captureCookies: true,
      carryCookies: hasPreviousCookieCapture,
      skipped: false,
      extractVariables: [],
    };

    const updatedSteps = [...currentWf.steps, newStep];
    const updatedWf = { ...currentWf, steps: updatedSteps };
    persistWorkflowState(updatedWf);
    setActiveStepIndex(updatedSteps.length - 1);
  };

  const handleInsertAuthPreset = (preset: {
    name: string;
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    url: string;
    headers: Record<string, string>;
    bodyPayload: string;
    expectedStatusCode?: number;
    extractVariables?: IWorkflowVariableExtract[];
  }) => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf) return;

    const newStep: IWorkflowStepData = {
      stepId: `step-${Date.now()}`,
      name: preset.name,
      url: preset.url,
      method: preset.method,
      headers: preset.headers,
      queryParams: {},
      bodyPayload: preset.bodyPayload,
      expectedStatusCode: preset.expectedStatusCode || 200,
      captureCookies: true,
      carryCookies: true,
      skipped: false,
      extractVariables: preset.extractVariables || [],
    };

    const updatedSteps = [...currentWf.steps, newStep];
    const updatedWf = { ...currentWf, steps: updatedSteps };
    persistWorkflowState(updatedWf);
    setActiveStepIndex(updatedSteps.length - 1);
    setIsAuthModalOpen(false);
  };

  const handleCloneStep = (index: number) => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf) return;
    const target = currentWf.steps[index];
    const cloned: IWorkflowStepData = JSON.parse(JSON.stringify(target));
    cloned.stepId = `step-${Date.now()}`;
    cloned.name = `${cloned.name} (Copy)`;
    const updatedSteps = [...currentWf.steps];
    updatedSteps.splice(index + 1, 0, cloned);
    const updatedWf = { ...currentWf, steps: updatedSteps };
    persistWorkflowState(updatedWf);
    setActiveStepIndex(index + 1);
  };

  const handleDeleteStep = (index: number) => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf || currentWf.steps.length <= 1) {
      alert('A workflow must have at least one step.');
      return;
    }
    const updatedSteps = currentWf.steps.filter((_, i) => i !== index);
    const updatedWf = { ...currentWf, steps: updatedSteps };
    persistWorkflowState(updatedWf);
    if (activeStepIndex >= updatedSteps.length) {
      setActiveStepIndex(updatedSteps.length - 1);
    }
  };

  const handleMoveStep = (index: number, direction: 'up' | 'down') => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf) return;
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= currentWf.steps.length) return;
    const updatedSteps = [...currentWf.steps];
    const temp = updatedSteps[index];
    updatedSteps[index] = updatedSteps[newIndex];
    updatedSteps[newIndex] = temp;
    const updatedWf = { ...currentWf, steps: updatedSteps };
    persistWorkflowState(updatedWf);
    setActiveStepIndex(newIndex);
  };

  const updateCurrentStep = (fields: Partial<IWorkflowStepData>) => {
    const currentWf = workflowRef.current || workflow;
    if (!currentWf || !currentWf.steps[activeStepIndex]) return;
    
    let updatedSteps = [...currentWf.steps];
    const updatedCurrent = {
      ...updatedSteps[activeStepIndex],
      ...fields,
    };
    updatedSteps[activeStepIndex] = updatedCurrent;

    if (fields.captureCookies === true) {
      updatedSteps = updatedSteps.map((step, idx) => {
        if (idx > activeStepIndex) {
          return { ...step, carryCookies: true };
        }
        return step;
      });
    }

    const updatedWf: WorkflowData = {
      ...currentWf,
      steps: updatedSteps,
      githubEnabled,
      githubRepo,
      githubBranch,
      notificationEmail,
    };

    persistWorkflowState(updatedWf);
  };

  // Two-way synchronization helpers: URL <-> Query Params (Postman Style)
  const syncUrlToParams = (newUrl: string) => {
    try {
      const qIdx = newUrl.indexOf('?');
      if (qIdx === -1) {
        updateCurrentStep({ url: newUrl, queryParams: {} });
        return;
      }

      const queryString = newUrl.substring(qIdx + 1);
      const params: Record<string, string> = {};

      if (queryString.trim()) {
        const parts = queryString.split('&');
        for (const part of parts) {
          if (!part) continue;
          const eqIdx = part.indexOf('=');
          const rawKey = eqIdx !== -1 ? part.substring(0, eqIdx) : part;
          const rawVal = eqIdx !== -1 ? part.substring(eqIdx + 1) : '';
          let key = rawKey;
          let val = rawVal;
          try {
            key = decodeURIComponent(rawKey);
          } catch {}
          try {
            val = decodeURIComponent(rawVal);
          } catch {}
          if (key) {
            params[key] = val;
          }
        }
      }

      updateCurrentStep({ url: newUrl, queryParams: params });
    } catch {
      updateCurrentStep({ url: newUrl });
    }
  };

  const syncParamsToUrl = (newParams: Record<string, string>) => {
    const rawUrl = currentStep.url || '';
    const qIdx = rawUrl.indexOf('?');
    const baseUrl = qIdx !== -1 ? rawUrl.substring(0, qIdx) : rawUrl;

    const validEntries = Object.entries(newParams).filter(([k]) => k.trim() !== '');
    let newUrl = baseUrl;
    if (validEntries.length > 0) {
      const qs = validEntries
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');
      newUrl = `${baseUrl}?${qs}`;
    }

    updateCurrentStep({ url: newUrl, queryParams: newParams });
  };

  const getMethodBadgeStyle = (method?: string) => {
    switch (method?.toUpperCase()) {
      case 'POST':
        return 'badge-post';
      case 'PUT':
        return 'badge-put';
      case 'DELETE':
        return 'badge-delete';
      default:
        return 'badge-get';
    }
  };

  // Listen for actions dispatched from the Top Header Hamburger Menu
  useEffect(() => {
    const handleOpenBaseUrl = () => setIsBaseUrlPopoverOpen(true);
    const handleOpenAiSpec = () => setIsAiSpecModalOpen(true);
    const handleOpenScannerEvent = () => handleOpenScanner();
    const handleOpenAuthPresets = () => setIsAuthModalOpen(true);
    const handleExportJsonEvent = () => handleExportWorkflowJSON();
    const handleOpenGithubEvent = () => handleOpenGithubModal();
    const handleOpenHistoryEvent = () => handleOpenHistory();
    const handleOpenGuideEvent = () => setIsGuideOpen(true);

    window.addEventListener('putman:open-base-url', handleOpenBaseUrl);
    window.addEventListener('putman:open-ai-spec', handleOpenAiSpec);
    window.addEventListener('putman:open-scanner', handleOpenScannerEvent);
    window.addEventListener('putman:open-auth-presets', handleOpenAuthPresets);
    window.addEventListener('putman:export-json', handleExportJsonEvent);
    window.addEventListener('putman:open-github', handleOpenGithubEvent);
    window.addEventListener('putman:open-history', handleOpenHistoryEvent);
    window.addEventListener('putman:open-guide', handleOpenGuideEvent);

    return () => {
      window.removeEventListener('putman:open-base-url', handleOpenBaseUrl);
      window.removeEventListener('putman:open-ai-spec', handleOpenAiSpec);
      window.removeEventListener('putman:open-scanner', handleOpenScannerEvent);
      window.removeEventListener('putman:open-auth-presets', handleOpenAuthPresets);
      window.removeEventListener('putman:export-json', handleExportJsonEvent);
      window.removeEventListener('putman:open-github', handleOpenGithubEvent);
      window.removeEventListener('putman:open-history', handleOpenHistoryEvent);
      window.removeEventListener('putman:open-guide', handleOpenGuideEvent);
    };
  }, [workflow, scannerRepoFullName, scannerBranch]);

  // Synchronize Active Workflow State to the Main Header (Navbar)
  useEffect(() => {
    if (!workflow) {
      setHeaderState(null);
      return;
    }
    setHeaderState({
      workflowName: workflow.name,
      setWorkflowName: (name: string) => {
        const current = workflowRef.current || workflow;
        if (current) persistWorkflowState({ ...current, name });
      },
      syncState,
      saving,
      onSave: handleSaveWorkflow,
      isRunning,
      onRunWorkflow: handleOpenPreflight,
    });
    return () => setHeaderState(null);
  }, [workflow, syncState, saving, isRunning]);

  if (loading || !workflow) {
    return (
      <div className="min-h-screen bg-black text-neutral-100 flex items-center justify-center font-mono">
        <div className="flex items-center gap-2 text-[#FF8A5C] text-xs">
          <RefreshCw className="w-4 h-4 animate-spin text-[#FF6C37]" /> Loading Workflow Builder Workspace...
        </div>
      </div>
    );
  }

  const currentStep = workflow.steps[activeStepIndex] || workflow.steps[0];
  const anyPreviousCookieCapture = workflow.steps.slice(0, activeStepIndex).some((s) => s.captureCookies !== false);

  // Extract all variables defined across all steps for auto-complete & tag highlighting
  const allExtractedVariables = workflow.steps.flatMap((s) => s.extractVariables || []);

  return (
    <div className="h-[calc(100vh-42px)] max-h-[calc(100vh-42px)] overflow-hidden font-mono flex flex-col p-2 space-y-0" style={{ backgroundColor: 'var(--color-canvas, #000000)', color: 'var(--color-text-primary, #e5e5e5)' }}>
      {/* Main Responsive Grid Layout (Takes the entire screen height!) */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch flex-1 min-h-0 overflow-hidden">
        {/* Left Column: Sequence Steps List */}
        <div className="lg:col-span-4 bg-[#121214] p-3 rounded-xl border-none shadow-xl flex flex-col h-full min-h-0 overflow-hidden">
          <div className="flex-shrink-0 flex items-center justify-between pb-2 gap-2">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 shrink-0">
              <Layers className="w-3.5 h-3.5 text-amber-400" /> Step Sequence
            </h3>

            <div className="flex items-center gap-1.5 min-w-0">
              {/* Global Base URL Override Control (Placed on the right side of Step Sequence) */}
              <button
                type="button"
                onClick={() => setIsBaseUrlPopoverOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 bg-[#161619] hover:bg-[#222228] text-neutral-300 hover:text-white text-[10px] rounded-lg transition-colors cursor-pointer border-none font-mono"
                title="Change Base URL across all workflow steps in 1 click"
              >
                <Globe className="w-3 h-3 text-[#FF6C37] shrink-0" />
                <span className="truncate max-w-[110px] sm:max-w-[130px] text-[10px]">{globalBaseUrl}</span>
                <ChevronDown className="w-3 h-3 text-neutral-400 shrink-0" />
              </button>

              <AnimatePresence>
                {isBaseUrlPopoverOpen && (
                  <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
                    <div className="fixed inset-0" onClick={() => setIsBaseUrlPopoverOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 10 }}
                      transition={{ duration: 0.15 }}
                      className="relative z-10 w-full max-w-md bg-[#121214] rounded-2xl p-5 shadow-2xl font-mono text-xs space-y-4 border border-neutral-800 select-none"
                    >
                      <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#1a1a1e] flex items-center justify-center text-[#FF6C37]">
                            <Globe className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-white text-xs">Bulk Base URL Override</h3>
                            <p className="text-[10px] text-neutral-400">Update host and port across all steps in 1 click</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsBaseUrlPopoverOpen(false)}
                          className="p-1.5 text-neutral-400 hover:text-white hover:bg-[#1a1a1e] rounded-lg transition-colors cursor-pointer border-none"
                        >
                          ✕
                        </button>
                      </div>

                      <p className="text-[11px] text-neutral-300 leading-relaxed">
                        Switch target server host/port across all <span className="text-white font-bold">{workflow.steps.length}</span> workflow steps:
                      </p>

                      <div className="space-y-2">
                        <input
                          type="text"
                          value={globalBaseUrl}
                          onChange={(e) => setGlobalBaseUrl(e.target.value)}
                          placeholder="e.g. http://localhost:5000"
                          className="w-full bg-[#18181c] text-xs font-mono text-white px-3 py-2 rounded-lg outline-none border border-neutral-800 focus:border-neutral-600"
                        />

                        {/* Presets */}
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {['http://localhost:3000', 'http://localhost:5000', 'http://localhost:8000', 'http://127.0.0.1:5001'].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setGlobalBaseUrl(preset)}
                              className="px-2 py-1 bg-[#18181c] hover:bg-[#222228] text-neutral-300 hover:text-white text-[10px] rounded-md font-bold transition-colors cursor-pointer border border-neutral-800/60"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            handleApplyBulkBaseUrl();
                            setIsBaseUrlPopoverOpen(false);
                          }}
                          className="w-full py-2 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer border-none flex items-center justify-center gap-1.5 shadow-md touch-press"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>Apply</span>
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              {/* Add Step button */}
              <button
                onClick={handleAddStep}
                className="inline-flex items-center gap-1 text-[10px] bg-[#161619] hover:bg-[#242429] text-white px-2.5 py-1 rounded-md transition-colors font-bold cursor-pointer border-none shrink-0"
              >
                <Plus className="w-3 h-3" /> Add Step
              </button>
            </div>
          </div>

          <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-1 pt-2">
            {workflow.steps.map((step, idx) => {
              const isActive = idx === activeStepIndex;
              const isSkipped = step.skipped === true;
              return (
                <div
                  key={step.stepId}
                  onClick={() => setActiveStepIndex(idx)}
                  className={`p-3 rounded-lg cursor-pointer transition-all flex items-center justify-between gap-2 w-full overflow-hidden border-none ${
                    isActive
                      ? 'bg-[#1a1a1e] text-white shadow-md border-l-2 border-[#FF6C37]'
                      : isSkipped
                      ? 'bg-[#121214]/40 opacity-50 text-neutral-500'
                      : 'bg-[#161619] hover:bg-[#1a1a1e] text-neutral-400'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${getMethodBadgeStyle(step.method)}`}>
                      {step.method}
                    </span>
                    <span className={`text-xs truncate font-medium min-w-0 flex-1 ${isSkipped ? 'line-through' : ''}`}>
                      {step.name}
                    </span>
                    {isSkipped && (
                      <span className="text-[9px] bg-neutral-800 text-neutral-400 px-1 py-0.2 rounded font-bold flex-shrink-0">
                        SKIP
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0 opacity-70 hover:opacity-100">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveStep(idx, 'up');
                      }}
                      disabled={idx === 0}
                      className="p-1 hover:text-white disabled:opacity-20 border-none bg-transparent"
                      title="Move Up"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveStep(idx, 'down');
                      }}
                      disabled={idx === workflow.steps.length - 1}
                      className="p-1 hover:text-white disabled:opacity-20 border-none bg-transparent"
                      title="Move Down"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloneStep(idx);
                      }}
                      className="p-1 hover:text-white border-none bg-transparent"
                      title="Clone Step"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteStep(idx);
                      }}
                      className="p-1 hover:text-red-400 border-none bg-transparent"
                      title="Delete Step"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Authentic Postman Inspector Workspace (90%+ Screen Height) */}
        <div ref={workspaceRef} className="lg:col-span-8 bg-[#121214] p-3 sm:p-4 rounded-xl border-none shadow-2xl flex flex-col justify-between h-full min-h-0 overflow-hidden w-full min-w-0 font-mono">
          {/* 1. Step Title Header Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pb-1 w-full font-mono">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 font-bold flex-shrink-0">Step {activeStepIndex + 1}:</span>
              <input
                type="text"
                value={currentStep.name}
                onChange={(e) => updateCurrentStep({ name: e.target.value })}
                className="bg-transparent text-xs sm:text-sm font-bold text-white px-2 py-1 rounded w-full sm:flex-1 border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0 font-mono"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 px-2.5 py-1 bg-[#18181c] rounded-lg text-xs text-neutral-400 font-mono">
                <span className="text-[11px]">Exp Status:</span>
                <input
                  type="number"
                  value={currentStep.expectedStatusCode || 200}
                  onChange={(e) =>
                    updateCurrentStep({ expectedStatusCode: parseInt(e.target.value) || 200 })
                  }
                  className="w-10 bg-transparent text-emerald-400 font-mono text-center font-bold text-xs focus:outline-none border-none"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (workflow) {
                    saveLocalWorkflow(workflow);
                  }
                  const stepIdParam = currentStep.stepId || `step-${activeStepIndex + 1}`;
                  router.push(`/workflows/${workflowId}/scale-test?stepId=${encodeURIComponent(stepIdParam)}&stepIndex=${activeStepIndex}`);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1 bg-gradient-to-r from-violet-600/20 to-indigo-600/20 hover:from-violet-600/35 hover:to-indigo-600/35 text-indigo-300 hover:text-white border border-indigo-500/30 hover:border-indigo-400/60 font-bold text-[11px] rounded-lg transition-all cursor-pointer whitespace-nowrap shadow-sm hover:shadow-indigo-500/20 active:scale-95"
                title="Launch high-concurrency Scale & Load Testing for this API"
              >
                <Gauge className="w-3.5 h-3.5 text-indigo-400" />
                <span>Scale Test</span>
              </button>
            </div>
          </div>

          {/* 2. Integrated Postman Address Bar & Test Step Now Button (Replaces "Send") */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full my-1 font-mono">
            {/* Integrated Address Bar Pill Container */}
            <div className="api-url-bar flex items-center bg-[#1c1c21] hover:bg-[#222228] focus-within:bg-[#222228] rounded-xl p-1 flex-1 min-w-0 shadow-inner transition-colors">
              {/* HTTP Method Dropdown */}
              <select
                value={currentStep.method}
                onChange={(e) => updateCurrentStep({ method: e.target.value as any })}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border-none focus:outline-none cursor-pointer flex-shrink-0 bg-transparent transition-colors ${
                  currentStep.method === 'POST' ? 'text-amber-400' :
                  currentStep.method === 'PUT' ? 'text-sky-400' :
                  currentStep.method === 'PATCH' ? 'text-purple-400' :
                  currentStep.method === 'DELETE' ? 'text-rose-400' :
                  'text-emerald-400'
                }`}
              >
                <option value="GET" className="bg-[#1c1c21] text-emerald-400 font-bold">GET</option>
                <option value="POST" className="bg-[#1c1c21] text-amber-400 font-bold">POST</option>
                <option value="PUT" className="bg-[#1c1c21] text-sky-400 font-bold">PUT</option>
                <option value="PATCH" className="bg-[#1c1c21] text-purple-400 font-bold">PATCH</option>
                <option value="DELETE" className="bg-[#1c1c21] text-rose-400 font-bold">DELETE</option>
                <option value="HEAD" className="bg-[#1c1c21] text-white font-bold">HEAD</option>
              </select>

              {/* Vertical Separator */}
              <div className="w-[1px] h-4 bg-neutral-700/80 mx-1 flex-shrink-0" />

              {/* Endpoint URL Input */}
              <div className="relative w-full flex-1 min-w-0">
                <input
                  type="text"
                  placeholder="https://hack-repo.vercel.app/api/schemes"
                  value={currentStep.url}
                  onFocus={() => setIsUrlDropdownOpen(true)}
                  onChange={(e) => {
                    syncUrlToParams(e.target.value);
                    setIsUrlDropdownOpen(true);
                  }}
                  className="w-full bg-transparent text-xs text-white px-2 py-1.5 focus:outline-none min-w-0 flex-1 font-mono placeholder-neutral-500 border-none"
                />

                {/* Autocomplete Overlay Dropdown */}
                {isUrlDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setIsUrlDropdownOpen(false)} />
                    <div className="absolute left-0 top-full mt-2 w-full bg-neutral-950/95 backdrop-blur-md rounded-xl p-2.5 shadow-2xl z-20 border border-white/10 space-y-2 max-h-64 overflow-y-auto font-mono text-xs">
                      <div className="text-[10px] text-neutral-400 font-bold px-1 uppercase tracking-wider flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-purple-400" /> Host & Endpoint Suggestions:
                        </span>
                        <span className="text-[9px] opacity-60">Click item to fill</span>
                      </div>

                      {/* Presets */}
                      <div className="flex flex-wrap gap-1">
                        {['http://localhost:3000', 'http://localhost:5000', 'http://localhost:8000', '{{baseUrl}}'].map((host) => (
                          <button
                            key={host}
                            type="button"
                            onClick={() => {
                              const cleanHost = host.replace(/\/$/, '');
                              let newTarget = '';
                              if (!currentStep.url || currentStep.url.startsWith('/')) {
                                newTarget = `${cleanHost}${currentStep.url.startsWith('/') ? '' : '/'}${currentStep.url}`;
                              } else {
                                try {
                                  const urlObj = new URL(currentStep.url);
                                  newTarget = `${cleanHost}${urlObj.pathname}${urlObj.search}`;
                                } catch {
                                  const pathPart = currentStep.url.replace(/^https?:\/\/[^\/]+/, '');
                                  newTarget = `${cleanHost}${pathPart.startsWith('/') ? '' : '/'}${pathPart}`;
                                }
                              }
                              syncUrlToParams(newTarget);
                              setIsUrlDropdownOpen(false);
                            }}
                            className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-purple-300 rounded text-[10px] font-bold transition-colors cursor-pointer border-none"
                          >
                            {host}
                          </button>
                        ))}
                      </div>

                      {/* Scanned Endpoints */}
                      {scannedEndpoints.length > 0 && (
                        <div className="space-y-1 pt-1.5 border-t border-neutral-900">
                          {scannedEndpoints
                            .filter((ep) => !currentStep.url || ep.path.toLowerCase().includes(currentStep.url.toLowerCase()) || ep.method.toLowerCase().includes(currentStep.url.toLowerCase()))
                            .slice(0, 10)
                            .map((ep, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  let host = 'http://localhost:5000';
                                  try {
                                    if (currentStep.url && currentStep.url.startsWith('http')) {
                                      host = new URL(currentStep.url).origin;
                                    }
                                  } catch {}
                                  const path = ep.path.startsWith('/') ? ep.path : `/${ep.path}`;
                                  const fullUrl = `${host}${path}`;
                                  updateCurrentStep({
                                    method: ep.method,
                                    bodyPayload: ep.suggestedBody || currentStep.bodyPayload,
                                  });
                                  syncUrlToParams(fullUrl);
                                  setIsUrlDropdownOpen(false);
                                }}
                                className="w-full text-left px-2.5 py-1.5 hover:bg-neutral-900 rounded-lg flex items-center justify-between transition-colors text-[11px] cursor-pointer border-none"
                              >
                                <div className="flex items-center gap-2">
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    ep.method === 'POST' ? 'bg-amber-950 text-amber-300' :
                                    ep.method === 'PUT' ? 'bg-sky-950 text-sky-300' :
                                    ep.method === 'DELETE' ? 'bg-rose-950 text-rose-300' :
                                    'bg-emerald-950 text-emerald-400'
                                  }`}>
                                    {ep.method}
                                  </span>
                                  <span className="text-white font-bold">{ep.path}</span>
                                </div>
                                <span className="text-[10px] text-neutral-400">{ep.framework || 'Route'}</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Active Test Session Jar Reset Pill */}
            {(Object.keys(liveCookieJar).length > 0 || Object.keys(liveVariablesMap).length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setLiveCookieJar({});
                  setLiveVariablesMap({});
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#18181c] hover:bg-[#242429] text-amber-300 text-[11px] font-bold rounded-xl border-none cursor-pointer flex-shrink-0 transition-colors"
                title="Active interactive test session jar. Click to clear stored cookies and variables."
              >
                <Cookie className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Active Jar ({Object.keys(liveCookieJar).length} cookies)</span>
                <span className="text-neutral-500 hover:text-white text-xs ml-0.5">✕</span>
              </button>
            )}

            {/* Postman Primary Action Button: "Test Step Now" (Replaces "Send") */}
            <button
              onClick={handleTestSingleStep}
              disabled={isSingleTesting}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-xs rounded-xl border-none transition-all shadow-md cursor-pointer flex-shrink-0"
            >
              {isSingleTesting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-white flex-shrink-0" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-white fill-current flex-shrink-0" />
              )}
              <span>{isSingleTesting ? 'Testing...' : 'Test Step Now'}</span>
            </button>
          </div>

          {/* AI Suggestions Banner */}
          {aiSuggestions.length > 0 && (
            <div className="p-3.5 bg-amber-950/30 rounded-xl space-y-1.5 border-none font-mono text-xs my-3 select-none shadow-md">
              <div className="flex items-center justify-between text-amber-300 font-bold">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" /> AI Codebase Insights ({aiSuggestions.length})
                </span>
                <button onClick={() => setAiSuggestions([])} className="text-[10px] text-neutral-400 hover:text-white cursor-pointer border-none bg-transparent">
                  Dismiss ✕
                </button>
              </div>
              <div className="space-y-1 text-[11px] text-neutral-300">
                {aiSuggestions.map((sug, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-amber-400 font-bold">•</span>
                    <span>{sug}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. REQUEST SECTION CONTAINER (Flat Postman Workspace) */}
          <div className="space-y-3 my-2 flex-1 flex flex-col justify-start w-full min-w-0 overflow-hidden">
            {/* Postman Tab Navigation Bar */}
            {(() => {
              const queryCount = Object.keys(currentStep.queryParams || {}).length;
              const headerCount = Object.keys(currentStep.headers || {}).length;
              const varCount = (currentStep.extractVariables || []).length;
              const hasBody = Boolean(currentStep.bodyPayload && currentStep.bodyPayload.trim() !== '');

              return (
                <div className="flex items-center gap-6 pt-1 pb-0 border-none text-xs overflow-x-auto flex-nowrap scrollbar-thin w-full font-mono">
                  <button
                    onClick={() => setActiveTab('body')}
                    className={`pb-2 transition-all flex items-center gap-1.5 whitespace-nowrap text-xs cursor-pointer border-t-0 border-x-0 border-b-2 bg-transparent ${
                      activeTab === 'body'
                        ? 'border-[#FF6C37] text-white font-bold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-200 font-medium'
                    }`}
                  >
                    <Code className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Body</span>
                    {hasBody && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />}
                  </button>

                  <button
                    onClick={() => setActiveTab('params')}
                    className={`pb-2 transition-all flex items-center gap-1.5 whitespace-nowrap text-xs cursor-pointer border-t-0 border-x-0 border-b-2 bg-transparent ${
                      activeTab === 'params'
                        ? 'border-[#FF6C37] text-white font-bold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-200 font-medium'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Params</span>
                    {queryCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-[#1e1e24] text-amber-300 text-[10px] rounded-full font-bold">
                        {queryCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => setActiveTab('headers')}
                    className={`pb-2 transition-all flex items-center gap-1.5 whitespace-nowrap text-xs cursor-pointer border-t-0 border-x-0 border-b-2 bg-transparent ${
                      activeTab === 'headers'
                        ? 'border-[#FF6C37] text-white font-bold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-200 font-medium'
                    }`}
                  >
                    <Key className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Headers</span>
                    {headerCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-[#1e1e24] text-emerald-400 text-[10px] rounded-full font-bold">
                        {headerCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => setActiveTab('cookies')}
                    className={`pb-2 transition-all flex items-center gap-1.5 whitespace-nowrap text-xs cursor-pointer border-t-0 border-x-0 border-b-2 bg-transparent ${
                      activeTab === 'cookies'
                        ? 'border-[#FF6C37] text-white font-bold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-200 font-medium'
                    }`}
                  >
                    <Cookie className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Cookies & Carry</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('variables')}
                    className={`pb-2 transition-all flex items-center gap-1.5 whitespace-nowrap text-xs cursor-pointer border-t-0 border-x-0 border-b-2 bg-transparent ${
                      activeTab === 'variables'
                        ? 'border-[#FF6C37] text-white font-bold'
                        : 'border-transparent text-neutral-400 hover:text-neutral-200 font-medium'
                    }`}
                  >
                    <Database className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Extract Variables</span>
                    {varCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-[#1e1e24] text-purple-300 text-[10px] rounded-full font-bold">
                        {varCount}
                      </span>
                    )}
                  </button>
                </div>
              );
            })()}

            {/* Request Tab Content Panel */}
            <div className="space-y-4 pt-1 w-full flex-1 flex flex-col min-h-0 overflow-y-auto pr-1">
              {/* Tab 1: Postman JSON Body Code Editor */}
              {activeTab === 'body' && (
                <div className="space-y-2.5 w-full flex-1 flex flex-col min-h-0">
                  <div className="flex items-center justify-between text-xs text-neutral-400 flex-wrap gap-2 shrink-0">
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="px-2 py-0.5 bg-[#1a1a1e] text-neutral-300 rounded text-[10px] font-bold">
                        JSON (application/json)
                      </span>
                      <span className="text-neutral-500">Supports <span className="text-amber-300">{"{{varName}}"}</span> variables</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={handlePrettifyJson}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FF6C37]/15 hover:bg-[#FF6C37]/25 text-[#FF8A5C] hover:text-[#FF6C37] text-[11px] font-bold rounded-lg transition-colors cursor-pointer border-none"
                        title="Format and prettify JSON payload"
                      >
                        <Sparkles className="w-3 h-3 text-[#FF6C37]" />
                        <span>Prettify JSON</span>
                      </button>

                      <button
                        onClick={() =>
                          updateCurrentStep({
                            bodyPayload: JSON.stringify({ email: 'user@example.com', token: '{{authToken}}' }, null, 2),
                          })
                        }
                        className="text-neutral-400 hover:text-white text-[11px] cursor-pointer bg-transparent border-none"
                      >
                        Insert Example JSON
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col min-h-[160px] request-body-container">
                    <JsonCodeEditor
                      value={currentStep.bodyPayload || ''}
                      onChange={(val) => updateCurrentStep({ bodyPayload: val })}
                      placeholder='{\n  "email": "user@example.com",\n  "token": "{{authToken}}"\n}'
                      minHeight="160px"
                      className="flex-1 min-h-[160px]"
                    />
                  </div>
                </div>
              )}

              {/* Tab 2: Postman Query Params Key-Value Editor */}
              {activeTab === 'params' && (
                <div className="space-y-3 w-full">
                  <div className="flex items-center justify-between text-xs text-neutral-400 flex-wrap gap-2">
                    <span className="font-mono text-neutral-300">URL Query Parameters (`?key=value`)</span>
                    <div className="flex items-center gap-2">
                      {Object.keys(currentStep.queryParams || {}).length > 0 && (
                        <button
                          type="button"
                          onClick={() => syncParamsToUrl({})}
                          className="px-2 py-1 bg-[#161619] hover:bg-[#202026] text-neutral-400 hover:text-rose-400 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer border-none"
                        >
                          Clear All
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const existing = currentStep.queryParams || {};
                          const nextIdx = Object.keys(existing).length + 1;
                          const newKey = `param_${nextIdx}`;
                          const updated = { ...existing, [newKey]: '' };
                          syncParamsToUrl(updated);
                        }}
                        className="px-2.5 py-1 bg-[#18181c] hover:bg-[#222228] text-amber-300 text-[11px] font-bold rounded-lg transition-colors cursor-pointer border-none"
                      >
                        + Add Query Param
                      </button>
                    </div>
                  </div>

                  {Object.entries(currentStep.queryParams || {}).length === 0 ? (
                    <div className="p-6 bg-[#0c0c0e] rounded-xl text-center text-neutral-500 text-xs border-none font-mono">
                      No query parameters configured. Click "+ Add Query Param" above or type directly into the URL bar (e.g. `?page=1`).
                    </div>
                  ) : (
                    Object.entries(currentStep.queryParams || {}).map(([key, val], idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center w-full font-mono">
                        <input
                          type="text"
                          value={key}
                          onChange={(e) => {
                            const newKey = e.target.value;
                            const copy: Record<string, string> = {};
                            Object.entries(currentStep.queryParams || {}).forEach(([k, v]) => {
                              if (k === key) {
                                copy[newKey] = v;
                              } else {
                                copy[k] = v;
                              }
                            });
                            syncParamsToUrl(copy);
                          }}
                          placeholder="Key (e.g. page)"
                          className="col-span-5 bg-[#161619] text-xs px-3 py-2 rounded-lg text-white border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                        />
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => {
                            const copy = { ...(currentStep.queryParams || {}), [key]: e.target.value };
                            syncParamsToUrl(copy);
                          }}
                          placeholder="Value (e.g. 1)"
                          className="col-span-6 bg-[#161619] text-xs px-3 py-2 rounded-lg text-amber-300 border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const copy = { ...(currentStep.queryParams || {}) };
                            delete copy[key];
                            syncParamsToUrl(copy);
                          }}
                          className="col-span-1 p-1.5 text-neutral-500 hover:text-red-400 flex items-center justify-center bg-transparent border-none cursor-pointer"
                          title="Remove parameter"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Tab 3: Postman Custom Headers Editor */}
              {activeTab === 'headers' && (
                <div className="space-y-3 w-full">
                  <div className="flex items-center justify-between text-xs text-neutral-400 flex-wrap gap-2">
                    <span className="font-mono">Custom HTTP Request Headers</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const existing = currentStep.headers || {};
                          updateCurrentStep({
                            headers: { ...existing, Authorization: 'Bearer {{userJwt}}' },
                          });
                        }}
                        className="px-2.5 py-1 bg-[#18181c] hover:bg-[#222228] text-emerald-400 text-[11px] font-bold rounded-lg transition-colors cursor-pointer border-none"
                      >
                        + Quick Bearer Token
                      </button>
                      <button
                        onClick={() => {
                          const existing = currentStep.headers || {};
                          updateCurrentStep({
                            headers: { ...existing, 'Custom-Header': 'value' },
                          });
                        }}
                        className="px-2.5 py-1 bg-[#18181c] hover:bg-[#222228] text-neutral-300 text-[11px] font-bold rounded-lg transition-colors cursor-pointer border-none"
                      >
                        + Add Header
                      </button>
                    </div>
                  </div>

                  {Object.entries(currentStep.headers || {}).map(([key, val], idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center w-full font-mono">
                      <input
                        type="text"
                        value={key}
                        onChange={(e) => {
                          const newKey = e.target.value;
                          const copy = { ...currentStep.headers };
                          delete copy[key];
                          copy[newKey] = val;
                          updateCurrentStep({ headers: copy });
                        }}
                        placeholder="Header (e.g. Authorization)"
                        className="col-span-5 bg-[#161619] text-xs px-3 py-2 rounded-lg text-white border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                      />
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => {
                          const copy = { ...currentStep.headers };
                          copy[key] = e.target.value;
                          updateCurrentStep({ headers: copy });
                        }}
                        placeholder="Value (e.g. Bearer {{userJwt}})"
                        className="col-span-6 bg-[#161619] text-xs px-3 py-2 rounded-lg text-emerald-300 border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                      />
                      <button
                        onClick={() => {
                          const copy = { ...currentStep.headers };
                          delete copy[key];
                          updateCurrentStep({ headers: copy });
                        }}
                        className="col-span-1 p-1.5 text-neutral-500 hover:text-red-400 flex items-center justify-center bg-transparent border-none cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 4: Cookie Jar & Carryover */}
              {activeTab === 'cookies' && (
                <div className="p-4 bg-[#0c0c0e] rounded-xl space-y-4 text-xs w-full font-mono border-none">
                  {anyPreviousCookieCapture && (
                    <div className="p-3 bg-[#18181c] text-emerald-400 rounded-lg flex items-center gap-2 text-[11px] font-bold border-none">
                      <Sparkles className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      Previous step captures cookies! Cookie carryover is active.
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <span className="font-bold text-white flex items-center gap-1.5 text-xs">
                        <Cookie className="w-4 h-4 text-amber-400" /> Capture Response Cookies
                      </span>
                      <p className="text-neutral-400 text-[11px]">
                        Records `Set-Cookie` headers from this endpoint response into active execution jar.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={currentStep.captureCookies !== false}
                      onChange={(e) => updateCurrentStep({ captureCookies: e.target.checked })}
                      className="w-4.5 h-4.5 accent-amber-500 rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-neutral-800 pt-3">
                    <div className="space-y-1">
                      <span className="font-bold text-white flex items-center gap-1.5 text-xs">
                        <Database className="w-4 h-4 text-sky-400" /> Carry Cookies in Request Header
                      </span>
                      <p className="text-neutral-400 text-[11px]">
                        Appends accumulated cookies from previous steps into `Cookie` request header.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={currentStep.carryCookies !== false}
                      onChange={(e) => updateCurrentStep({ carryCookies: e.target.checked })}
                      className="w-4.5 h-4.5 accent-sky-500 rounded cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Tab 5: Variable Extraction Rules */}
              {activeTab === 'variables' && (
                <div className="space-y-3 w-full">
                  <div className="flex items-center justify-between text-xs text-neutral-400 flex-wrap gap-2">
                    <span className="font-mono">Extract Response JSON Values into Context Variables</span>
                    <button
                      onClick={() => {
                        const list = currentStep.extractVariables || [];
                        updateCurrentStep({
                          extractVariables: [...list, { varName: 'userJwt', jsonPath: 'token' }],
                        });
                      }}
                      className="px-2.5 py-1 bg-[#18181c] hover:bg-[#222228] text-purple-300 text-[11px] font-bold rounded-lg transition-colors cursor-pointer border-none"
                    >
                      + Add Variable Rule
                    </button>
                  </div>

                  {(currentStep.extractVariables || []).length === 0 ? (
                    <div className="p-6 bg-[#0c0c0e] rounded-xl text-center text-neutral-500 text-xs border-none font-mono">
                      No extraction rules defined. Extract variables like `token` or `data.user.id` to pass into future steps as `{"{{userJwt}}"}`.
                    </div>
                  ) : (
                    (currentStep.extractVariables || []).map((ext, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center w-full font-mono">
                        <input
                          type="text"
                          value={ext.varName}
                          onChange={(e) => {
                            const list = [...(currentStep.extractVariables || [])];
                            list[idx].varName = e.target.value;
                            updateCurrentStep({ extractVariables: list });
                          }}
                          placeholder="Variable (e.g. userJwt)"
                          className="col-span-5 bg-[#161619] text-xs px-3 py-2 rounded-lg text-purple-300 font-bold border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                        />
                        <input
                          type="text"
                          value={ext.jsonPath}
                          onChange={(e) => {
                            const list = [...(currentStep.extractVariables || [])];
                            list[idx].jsonPath = e.target.value;
                            updateCurrentStep({ extractVariables: list });
                          }}
                          placeholder="JSON Path (e.g. token)"
                          className="col-span-6 bg-[#161619] text-xs px-3 py-2 rounded-lg text-white border-none focus:outline-none focus:ring-1 focus:ring-white/20 min-w-0"
                        />
                        <button
                          onClick={() => {
                            const list = (currentStep.extractVariables || []).filter((_, i) => i !== idx);
                            updateCurrentStep({ extractVariables: list });
                          }}
                          className="col-span-1 p-1.5 text-neutral-500 hover:text-red-400 flex items-center justify-center bg-transparent border-none cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Postman Horizontal Split-Pane Drag Resizer Handle */}
          <div
            onMouseDown={handleMouseDownResizer}
            onTouchStart={handleTouchStartResizer}
            className={`w-full h-3.5 my-0.5 cursor-row-resize flex items-center justify-center transition-colors select-none group shrink-0 rounded-md ${
              isDraggingResizer ? 'bg-blue-600/70 shadow-sm' : 'bg-[#18181c] hover:bg-blue-500/30'
            }`}
            title="Drag up/down to resize Request & Response panels"
          >
            <div className={`h-1 rounded-full transition-all pointer-events-none ${isDraggingResizer ? 'w-24 bg-white' : 'w-12 bg-neutral-600 group-hover:bg-blue-400'}`} />
          </div>

          {/* 4. BOTTOM RESPONSE SECTION (Always Present & Resizable Like Postman) */}
          <div style={{ height: `${responsePanelHeight}px` }} className="w-full flex flex-col overflow-hidden shrink-0">
            <ApiResponseDrawer
              result={
                singleTestResult
                  ? {
                      stepId: (singleTestResult as any).stepId,
                      stepName: singleTestResult.stepName,
                      url: singleTestResult.url,
                      method: singleTestResult.method,
                      status: singleTestResult.status as any,
                      statusCode: singleTestResult.statusCode,
                      latencyMs: singleTestResult.latencyMs,
                      errorMessage: singleTestResult.errorMessage,
                      responseBody: singleTestResult.responseBody,
                      responseSnippet: (singleTestResult as any).responseSnippet,
                      headers: (singleTestResult as any).responseHeaders || (singleTestResult as any).headers || {},
                      cookies: singleTestResult.capturedCookies,
                      extractedVars: singleTestResult.extractedVars,
                      executionSource: singleTestResult.url?.includes('localhost') || singleTestResult.url?.includes('127.0.0.1') ? 'browser' : 'cloud',
                      timestamp: new Date().toLocaleTimeString(),
                    }
                  : {
                      status: 'skipped',
                      statusCode: 0,
                      latencyMs: 0,
                      responseSnippet: 'Response panel ready. Click Test Step Now above to execute request and inspect live payload, headers & cookies.',
                      headers: {},
                      cookies: {},
                      extractedVars: {},
                    }
              }
              title={`Response Telemetry: ${workflow?.steps[activeStepIndex]?.name || 'Request'}`}
              onClose={singleTestResult ? () => setSingleTestResult(null) : undefined}
            />
          </div>
        </div>
      </div>

      {/* Pre-Flight Run & Step Skipping Confirmation Modal */}
      <AnimatePresence>
        {isPreflightOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-neutral-950 p-6 rounded-xl max-w-lg w-full space-y-4 border border-white/10 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Play className="w-4 h-4 text-[#FF6C37] fill-current" /> Confirm Execution & Step Preferences
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    Select steps to include or skip (e.g. skip signup if user already exists).
                  </p>
                </div>
                <button onClick={() => setIsPreflightOpen(false)} className="text-neutral-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-neutral-900/60 rounded-lg border border-white/5 text-[#FF8A5C] text-[11px] font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FF6C37] flex-shrink-0" />
                Tip: Uncheck steps like Signup if your user account is already created!
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {workflow.steps.map((step, idx) => {
                  const isIncluded = step.skipped !== true;
                  return (
                    <div
                      key={step.stepId}
                      onClick={() => {
                        const updated = [...workflow.steps];
                        updated[idx].skipped = isIncluded;
                        setWorkflow({ ...workflow, steps: updated });
                      }}
                      className={`p-3 rounded-lg flex items-center justify-between cursor-pointer transition-all border ${
                        isIncluded ? 'bg-neutral-900 border-white/10 text-white' : 'bg-neutral-900/40 border-white/5 text-neutral-500 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isIncluded}
                          onChange={() => {}}
                          className="w-4 h-4 accent-[#FF6C37] rounded cursor-pointer"
                        />
                        <div>
                          <div className={`font-bold text-xs ${!isIncluded ? 'line-through' : ''}`}>
                            {step.name}
                          </div>
                          <div className="text-[10px] text-neutral-400">{step.method} • {step.url}</div>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          isIncluded ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30' : 'bg-neutral-800 text-neutral-400'
                        }`}
                      >
                        {isIncluded ? 'RUN' : 'SKIP'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-900">
                <button
                  type="button"
                  onClick={() => setIsPreflightOpen(false)}
                  className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs rounded-lg border border-white/10 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStartWorkflowRun}
                  className="px-5 py-2 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white text-xs rounded-lg border-none font-bold shadow-lg shadow-[#FF6C37]/20 flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Start Workflow Execution
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Integration & OAuth Custom Endpoint Guide Modal */}
      <AnimatePresence>
        {isGuideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-neutral-950 p-6 rounded-xl max-w-xl w-full space-y-4 border border-white/10 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FF6C37]" /> OAuth & Custom Service Integration Guide
                </h3>
                <button onClick={() => setIsGuideOpen(false)} className="text-neutral-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 text-neutral-300 leading-relaxed">
                <p className="text-xs text-neutral-400">
                  How to test custom Google / GitHub OAuth endpoints like <code className="text-[#FF8A5C] font-bold">https://x.com/api/login-google</code> in the Flow Runner:
                </p>

                <div className="p-3 bg-neutral-900/90 rounded-lg space-y-2 border border-white/5">
                  <div className="font-bold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF6C37] text-white flex items-center justify-center text-[10px]">1</span>
                    Configure OAuth API Request Step
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-neutral-400 space-y-1 pl-2">
                    <li>Method: <strong className="text-amber-400">POST</strong></li>
                    <li>URL: <code className="text-emerald-400">https://x.com/api/login-google</code></li>
                    <li>Headers: <code className="text-neutral-200">Content-Type: application/json</code></li>
                    <li>Body Payload: Pass test ID token or email: <code className="text-[#FF8A5C]">&#123;&quot;idToken&quot;: &quot;test_token&quot;&#125;</code></li>
                  </ul>
                </div>

                <div className="p-3 bg-neutral-900/90 rounded-lg space-y-2 border border-white/5">
                  <div className="font-bold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF6C37] text-white flex items-center justify-center text-[10px]">2</span>
                    Extract Context Variables into Token
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-neutral-400 space-y-1 pl-2">
                    <li>Go to <strong className="text-[#FF8A5C]">Extract Variables</strong> tab on Step 1.</li>
                    <li>Variable Name: <code className="text-[#FF8A5C]">userJwt</code></li>
                    <li>JSON Path: <code className="text-emerald-400">token</code> (or <code className="text-emerald-400">data.accessToken</code>)</li>
                  </ul>
                </div>

                <div className="p-3 bg-neutral-900/90 rounded-lg space-y-2 border border-white/5">
                  <div className="font-bold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF6C37] text-white flex items-center justify-center text-[10px]">3</span>
                    Chain Token in Subsequent API Requests
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-neutral-400 space-y-1 pl-2">
                    <li>Add Step 2 (e.g. <code className="text-emerald-400">https://x.com/api/user/profile</code>).</li>
                    <li>Headers: Add <code className="text-[#FF8A5C]">Authorization: Bearer {"{{userJwt}}"}</code>.</li>
                    <li>All subsequent requests will run authenticated as your OAuth user!</li>
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-end pt-3 border-t border-neutral-900">
                <button
                  type="button"
                  onClick={() => setIsGuideOpen(false)}
                  className="px-5 py-2 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white text-xs rounded-lg font-bold shadow-md cursor-pointer"
                >
                  Got It! Close Guide
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Predefined Auth Step Helpers Modal */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-neutral-950 p-6 rounded-xl max-w-2xl w-full space-y-4 border border-white/10 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Key className="w-4 h-4 text-amber-400" /> Predefined Authentication Step Library
                </h3>
                <button onClick={() => setIsAuthModalOpen(false)} className="text-neutral-400 hover:text-white border-none bg-transparent cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-neutral-400 leading-relaxed">
                Select a standard auth preset to instantly append a pre-configured, best-practice authentication step with automatic token extraction:
              </p>

              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {/* Google OAuth Preset */}
                <div className="p-3.5 bg-neutral-900/80 rounded-xl space-y-2 border border-white/5 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                        Google OAuth 2.0
                      </span>
                      <span className="font-bold text-white text-xs">Google OAuth Token Sync Step</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Simulates frontend <code className="text-[#FF8A5C]">signIn(&apos;google&apos;)</code>. Sends Google ID token to <code className="text-emerald-400">POST /api/auth/google</code> and extracts <code className="text-amber-300">authToken</code>.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleInsertAuthPreset({
                        name: 'Google OAuth Token Exchange',
                        method: 'POST',
                        url: 'https://your-api.com/api/auth/google',
                        headers: { 'Content-Type': 'application/json' },
                        bodyPayload: '{\n  "email": "user@gmail.com",\n  "name": "Google User",\n  "provider": "google",\n  "googleIdToken": "mock_google_id_token_xyz"\n}',
                        expectedStatusCode: 200,
                        extractVariables: [{ jsonPath: 'token', varName: 'authToken' }],
                      })
                    }
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border-none flex-shrink-0 cursor-pointer transition-colors"
                  >
                    + Insert Step
                  </button>
                </div>

                {/* Supabase Password Grant Preset */}
                <div className="p-3.5 bg-neutral-900/80 rounded-xl space-y-2 border border-white/5 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        Supabase Auth
                      </span>
                      <span className="font-bold text-white text-xs">Supabase Password Sign In</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Hits Supabase Auth REST API (<code className="text-emerald-400">POST /auth/v1/token?grant_type=password</code>) with <code className="text-[#FF8A5C]">apikey</code> header and extracts <code className="text-amber-300">supabaseToken</code>.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleInsertAuthPreset({
                        name: 'Supabase Auth (Password Grant)',
                        method: 'POST',
                        url: 'https://YOUR_PROJECT_ID.supabase.co/auth/v1/token?grant_type=password',
                        headers: {
                          'Content-Type': 'application/json',
                          apikey: 'YOUR_SUPABASE_ANON_KEY',
                        },
                        bodyPayload: '{\n  "email": "user@example.com",\n  "password": "YOUR_PASSWORD"\n}',
                        expectedStatusCode: 200,
                        extractVariables: [{ jsonPath: 'access_token', varName: 'supabaseToken' }],
                      })
                    }
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border-none flex-shrink-0 cursor-pointer transition-colors"
                  >
                    + Insert Step
                  </button>
                </div>

                {/* Supabase Session Sync Preset */}
                <div className="p-3.5 bg-neutral-900/80 rounded-xl space-y-2 border border-white/5 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        Supabase Sync
                      </span>
                      <span className="font-bold text-white text-xs">Supabase Session Backend Sync</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Forwards <code className="text-[#FF8A5C]">&#123;&#123;supabaseToken&#125;&#125;</code> to your custom backend sync endpoint (<code className="text-emerald-400">POST /api/auth/supabase-sync</code>).
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleInsertAuthPreset({
                        name: 'Supabase Session Sync to Backend',
                        method: 'POST',
                        url: 'https://your-api.com/api/auth/supabase-sync',
                        headers: { 'Content-Type': 'application/json' },
                        bodyPayload: '{\n  "supabaseToken": "{{supabaseToken}}",\n  "provider": "supabase"\n}',
                        expectedStatusCode: 200,
                        extractVariables: [{ jsonPath: 'token', varName: 'authToken' }],
                      })
                    }
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border-none flex-shrink-0 cursor-pointer transition-colors"
                  >
                    + Insert Step
                  </button>
                </div>

                {/* GitHub OAuth Preset */}
                <div className="p-3.5 bg-neutral-900/80 rounded-xl space-y-2 border border-white/5 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                        GitHub OAuth
                      </span>
                      <span className="font-bold text-white text-xs">GitHub OAuth Code Exchange</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Exchanges a temporary OAuth code for access token via <code className="text-emerald-400">POST /api/auth/github</code> and extracts <code className="text-amber-300">githubToken</code>.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleInsertAuthPreset({
                        name: 'GitHub OAuth Code Exchange',
                        method: 'POST',
                        url: 'https://your-api.com/api/auth/github',
                        headers: { 'Content-Type': 'application/json' },
                        bodyPayload: '{\n  "code": "github_oauth_code_12345",\n  "state": "csrf_state_xyz"\n}',
                        expectedStatusCode: 200,
                        extractVariables: [{ jsonPath: 'access_token', varName: 'githubToken' }],
                      })
                    }
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border-none flex-shrink-0 cursor-pointer transition-colors"
                  >
                    + Insert Step
                  </button>
                </div>

                {/* Bearer Authorized Request Preset */}
                <div className="p-3.5 bg-neutral-900/80 rounded-xl space-y-2 border border-white/5 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        Bearer Token
                      </span>
                      <span className="font-bold text-white text-xs">Authenticated User Profile Request</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Standard authenticated API call carrying <code className="text-[#FF8A5C]">Authorization: Bearer &#123;&#123;authToken&#125;&#125;</code> header.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleInsertAuthPreset({
                        name: 'Authenticated Profile API Request',
                        method: 'GET',
                        url: 'https://your-api.com/api/user/profile',
                        headers: {
                          Authorization: 'Bearer {{authToken}}',
                          Accept: 'application/json',
                        },
                        bodyPayload: '',
                        expectedStatusCode: 200,
                        extractVariables: [],
                      })
                    }
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border-none flex-shrink-0 cursor-pointer transition-colors"
                  >
                    + Insert Step
                  </button>
                </div>

                {/* Styra OPA Policy Decision Preset */}
                <div className="p-3.5 bg-neutral-900/80 rounded-xl space-y-2 border border-white/5 hover:border-amber-500/30 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                        Styra DAS / OPA
                      </span>
                      <span className="font-bold text-white text-xs">Styra OPA Policy Decision Evaluation</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Evaluates authorization policy decisions via Styra DAS or local OPA (<code className="text-emerald-400">POST /v1/data/app/authz/allow</code>) and extracts <code className="text-amber-300">isAllowed</code>.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleInsertAuthPreset({
                        name: 'Styra OPA Policy Evaluation',
                        method: 'POST',
                        url: 'https://YOUR_ORG.styra.com/v1/data/app/authz/allow',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: 'Bearer YOUR_STYRA_API_TOKEN',
                        },
                        bodyPayload: '{\n  "input": {\n    "user": {\n      "id": "user_123",\n      "roles": ["admin"]\n    },\n    "action": "READ",\n    "resource": "/api/documents/101"\n  }\n}',
                        expectedStatusCode: 200,
                        extractVariables: [{ jsonPath: 'result.allow', varName: 'isAllowed' }],
                      })
                    }
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border-none flex-shrink-0 cursor-pointer transition-colors"
                  >
                    + Insert Step
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end pt-3 border-t border-neutral-900">
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(false)}
                  className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs rounded-lg border border-white/10 font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Google / OAuth Login Screen Modal */}
      <AnimatePresence>
        {isOAuthPopupOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-neutral-950 p-6 rounded-2xl max-w-md w-full space-y-4 border border-white/10 shadow-2xl relative overflow-hidden"
            >
              {/* Header Bar */}
              <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold">
                    G
                  </div>
                  <h3 className="text-sm font-bold text-white">Google OAuth 2.0 Identity Server</h3>
                </div>
                <button
                  onClick={() => setIsOAuthPopupOpen(false)}
                  className="text-neutral-400 hover:text-white border-none bg-transparent cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Client App ID Input Configuration */}
              <div className="space-y-1.5 bg-neutral-900/60 p-3 rounded-xl border border-white/5">
                <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block">
                  OAuth Client App ID (Client ID):
                </label>
                <input
                  type="text"
                  value={oauthAppId}
                  onChange={(e) => setOauthAppId(e.target.value)}
                  placeholder="e.g. 84920491-google-oauth.apps.googleusercontent.com"
                  className="w-full bg-black text-white text-xs px-3 py-1.5 rounded-lg border border-white/10 focus:outline-none focus:border-blue-400 font-mono"
                />
              </div>

              {/* Real OAuth Web Page Redirect Launcher */}
              <div className="space-y-1.5 bg-neutral-900/60 p-3 rounded-xl border border-white/5">
                <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block">
                  Real Application / Auth Page URL:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={realAuthUrl}
                    onChange={(e) => setRealAuthUrl(e.target.value)}
                    placeholder="e.g. http://localhost:3000/login"
                    className="flex-1 bg-black text-white text-xs px-3 py-1.5 rounded-lg border border-white/10 focus:outline-none focus:border-blue-400 font-mono min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const redirectCallback = `${window.location.origin}/workflows/oauth-callback`;
                      const targetUrl = realAuthUrl.includes('?')
                        ? `${realAuthUrl}&redirect_uri=${encodeURIComponent(redirectCallback)}`
                        : `${realAuthUrl}?redirect_uri=${encodeURIComponent(redirectCallback)}`;
                      window.open(targetUrl, 'WakeUpRealOAuthWindow', 'width=600,height=700,left=300,top=150');
                    }}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg border-none cursor-pointer flex-shrink-0 flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Launch Real Window
                  </button>
                </div>
                <p className="text-[10px] text-neutral-500 pt-0.5">
                  Opens a real browser popup window. Upon login redirect to <code className="text-[#FF8A5C]">/workflows/oauth-callback</code>, token will be automatically captured into step variable!
                </p>
              </div>

              {/* Interactive Google Sign-In Card (Simulating standard OAuth popup screen) */}
              <div className="bg-neutral-900/90 rounded-2xl p-5 border border-white/5 space-y-4 shadow-inner text-center">
                <div className="space-y-1">
                  <h4 className="text-base font-bold text-white">Sign in with Google</h4>
                  <p className="text-[11px] text-neutral-400">
                    Choose an account to continue to your runtime app
                  </p>
                </div>

                {/* Account Selection Cards */}
                <div className="space-y-2 text-left">
                  {/* Account Option 1 */}
                  <button
                    onClick={() => {
                      const userEmail = 'ritikvermav5@gmail.com';
                      const userName = 'Ritik Verma';
                      const mockToken = `mock_google_id_token_${Date.now()}`;
                      
                      setOauthSelectedAccount(userEmail);
                      updateCurrentStep({
                        bodyPayload: JSON.stringify(
                          {
                            email: userEmail,
                            name: userName,
                            provider: 'google',
                            googleIdToken: mockToken,
                            clientId: oauthAppId,
                          },
                          null,
                          2
                        ),
                        extractVariables: [
                          ...(currentStep.extractVariables || []).filter((v) => v.varName !== 'authToken'),
                          { jsonPath: 'token', varName: 'authToken' },
                        ],
                      });
                      setTimeout(() => {
                        setIsOAuthPopupOpen(false);
                      }, 1200);
                    }}
                    className="w-full p-3 bg-neutral-950 hover:bg-neutral-800/80 rounded-xl border border-white/5 transition-all flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#FF6C37]/20 text-[#FF8A5C] font-bold flex items-center justify-center text-xs">
                        RV
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-blue-300 transition-colors">
                          Ritik Verma
                        </div>
                        <div className="text-[10px] text-neutral-400">ritikvermav5@gmail.com</div>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>

                  {/* Account Option 2 */}
                  <button
                    onClick={() => {
                      const userEmail = 'dev.user@gmail.com';
                      const userName = 'Developer User';
                      const mockToken = `mock_google_id_token_${Date.now()}`;

                      setOauthSelectedAccount(userEmail);
                      updateCurrentStep({
                        bodyPayload: JSON.stringify(
                          {
                            email: userEmail,
                            name: userName,
                            provider: 'google',
                            googleIdToken: mockToken,
                            clientId: oauthAppId,
                          },
                          null,
                          2
                        ),
                        extractVariables: [
                          ...(currentStep.extractVariables || []).filter((v) => v.varName !== 'authToken'),
                          { jsonPath: 'token', varName: 'authToken' },
                        ],
                      });
                      setTimeout(() => {
                        setIsOAuthPopupOpen(false);
                      }, 1200);
                    }}
                    className="w-full p-3 bg-neutral-950 hover:bg-neutral-800/80 rounded-xl border border-white/5 transition-all flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-600/30 text-blue-300 font-bold flex items-center justify-center text-xs">
                        DU
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-blue-300 transition-colors">
                          Developer User
                        </div>
                        <div className="text-[10px] text-neutral-400">dev.user@gmail.com</div>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                </div>

                {/* Status / Success Notification */}
                {oauthSelectedAccount && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] rounded-xl font-bold flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Selected {oauthSelectedAccount}! Credentials & Token bound to step.</span>
                  </motion.div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[10px] text-neutral-400">
                  App ID: <code className="text-blue-300">{oauthAppId.slice(0, 20)}...</code>
                </span>
                <button
                  type="button"
                  onClick={() => setIsOAuthPopupOpen(false)}
                  className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs rounded-lg border border-white/10 font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* GitHub A-to-Z Integration Control Center Modal */}
        {isGithubModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-neutral-950 p-6 rounded-2xl max-w-4xl w-full space-y-5 border-none shadow-2xl relative overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-neutral-900 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-950 text-emerald-400 flex items-center justify-center font-bold shadow-lg">
                    <GitBranch className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white tracking-wide">
                        GitHub Integration Center (A-to-Z)
                      </h3>
                      {githubEnabled ? (
                        <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] rounded font-bold font-mono border border-emerald-500/30 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          ACTIVE & CONNECTED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-neutral-900 text-neutral-400 text-[10px] rounded font-bold font-mono border border-neutral-800">
                          DISCONNECTED
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-neutral-400 block pt-0.5">
                      Repo binding, automated webhooks, push test simulations, endpoint scanner & commit audit logs
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsGithubModalOpen(false)}
                  className="text-neutral-400 hover:text-white border-none bg-transparent cursor-pointer p-1 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Sub-Tab Navigation Header */}
              <div className="flex items-center gap-2 border-b border-neutral-900 pb-2.5 overflow-x-auto shrink-0 select-none font-mono">
                <button
                  type="button"
                  onClick={() => setGithubModalTab('config')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
                    githubModalTab === 'config'
                      ? 'bg-neutral-800 text-white shadow'
                      : 'bg-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5 text-purple-400" />
                  <span>Configuration</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGithubModalTab('simulation')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
                    githubModalTab === 'simulation'
                      ? 'bg-neutral-800 text-white shadow'
                      : 'bg-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>Git Simulation</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGithubModalTab('scanner')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
                    githubModalTab === 'scanner'
                      ? 'bg-neutral-800 text-white shadow'
                      : 'bg-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FF6C37]" />
                  <span>Code Scanner</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGithubModalTab('history');
                    loadPastRuns();
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
                    githubModalTab === 'history'
                      ? 'bg-neutral-800 text-white shadow'
                      : 'bg-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <History className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Delivery Logs</span>
                </button>
              </div>

              {/* Modal Body Content (Scrollable) */}
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                {/* TAB 1: Repo & Webhook Config */}
                {githubModalTab === 'config' && (
                  <div className="space-y-4">
                    {/* Enable Switch Toggle Banner */}
                    <div className="p-4 bg-neutral-900 rounded-xl flex items-center justify-between border-none select-none">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-white block flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-emerald-400" /> Enable GitHub Push Trigger
                        </span>
                        <span className="text-[11px] text-neutral-400 block">
                          Automatically run this flow whenever code is pushed to your connected repository branch
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGithubEnabled(!githubEnabled)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors border-none cursor-pointer ${
                          githubEnabled ? 'bg-emerald-600' : 'bg-neutral-800'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white transition-transform ${
                            githubEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Webhook Active & Verified Detection Badge */}
                    {(() => {
                      const activeRepo = githubRepo || workflow?.githubRepo;
                      const activeBranch = githubBranch || workflow?.githubBranch || 'main';
                      const matchingWebhookLog = rawWebhookLogs.find(
                        (l) =>
                          (l.repoFullName && l.repoFullName.toLowerCase() === (activeRepo || '').toLowerCase()) ||
                          l.status === 'SUCCESS' ||
                          l.status === 'PING'
                      );
                      const isWebhookVerified = Boolean(matchingWebhookLog || (workflow?.githubEnabled && activeRepo));

                      if (!isWebhookVerified) return null;

                      return (
                        <div className="p-4 bg-emerald-950/30 rounded-xl space-y-2 border-none">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <div>
                                <span className="text-xs font-bold text-white block flex items-center gap-1.5">
                                  Webhook Active & Verified
                                </span>
                                <span className="text-[11px] text-neutral-300 block font-mono">
                                  {activeRepo} (Branch: <span className="text-emerald-400">{activeBranch}</span>)
                                </span>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 bg-emerald-900/60 text-emerald-300 text-[10px] font-mono font-bold rounded">
                              READY FOR COMMITS
                            </span>
                          </div>
                          {matchingWebhookLog && (
                            <div className="pt-2 border-t border-emerald-900/30 text-[11px] text-neutral-300 flex items-center justify-between font-mono">
                              <span>
                                Last Event: <strong className="text-white">{matchingWebhookLog.githubEvent || 'push'}</strong> on branch <strong className="text-emerald-400">{matchingWebhookLog.branch}</strong>
                              </span>
                              <span className="text-neutral-400 text-[10px]">
                                {new Date(matchingWebhookLog.receivedAt).toLocaleTimeString()}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Repository Grid & Selection Section */}
                    <div className="space-y-3 p-4 bg-neutral-900 rounded-xl border-none font-mono">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2">
                          <FolderGit2 className="w-4 h-4 text-[#FF8A5C]" />
                          <span className="text-xs font-bold text-white uppercase tracking-wider">
                            Select Repository ({fetchedRepos.length})
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-500" />
                            <input
                              type="text"
                              value={repoSearchQuery}
                              onChange={(e) => setRepoSearchQuery(e.target.value)}
                              placeholder="Filter repositories..."
                              className="pl-8 pr-3 py-1.5 bg-black border-none rounded-xl text-white text-xs outline-none font-mono w-48"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              openGithubAppInstallPopup({
                                installUrl: githubAppConfig?.installUrl || 'https://github.com/apps/letsWakeUp/installations/new',
                                state: workflowId,
                                onSuccess: async (data: any) => {
                                  if (data.installationId) {
                                    try {
                                      await bindUserGithubInstallationId(data.installationId);
                                    } catch (e) {
                                      console.error('Failed to bind installation ID:', e);
                                    }
                                  } else {
                                    try {
                                      await syncUserGithubStatus();
                                    } catch (e) {
                                      console.error('Failed to sync GitHub installation status:', e);
                                    }
                                  }
                                  handleFetchGithubRepos();
                                },
                              });
                            }}
                            className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-750 text-neutral-200 hover:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer border-none flex items-center gap-1.5"
                            title="Connect or Re-authorize GitHub App"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#FF6C37]" />
                            <span>Connect GitHub</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleFetchGithubRepos()}
                            className="p-2 bg-black hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-xl border-none cursor-pointer transition-colors"
                            title="Refresh Repositories"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingRepos ? 'animate-spin text-[#FF6C37]' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {isFetchingRepos && fetchedRepos.length === 0 ? (
                        <div className="p-6 text-center text-neutral-400 text-xs font-mono flex items-center justify-center gap-2 bg-black rounded-xl">
                          <RefreshCw className="w-4 h-4 animate-spin text-[#FF8A5C]" /> Loading accessible repositories...
                        </div>
                      ) : fetchedRepos.length === 0 ? (
                        <div className="p-4 bg-black rounded-xl text-neutral-400 text-xs font-mono text-center space-y-1">
                          <p>No repositories retrieved.</p>
                          <p className="text-[10px] text-neutral-500">
                            Connect your GitHub App or enter a PAT token in advanced options below to load your public/private repositories.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                          {fetchedRepos
                            .filter((r) => r.full_name.toLowerCase().includes(repoSearchQuery.toLowerCase()))
                            .map((repo) => {
                              const isSelected = githubRepo.toLowerCase() === repo.full_name.toLowerCase();
                              return (
                                <div
                                  key={repo.id}
                                  onClick={() => handleSelectRepoAndFetchBranches(repo)}
                                  className={`p-3 rounded-xl flex flex-col justify-between text-xs transition-all cursor-pointer space-y-2 border-none ${
                                    isSelected
                                      ? 'bg-[#FF6C37]/15 ring-1 ring-[#FF6C37]/50 shadow-md'
                                      : 'bg-black hover:bg-neutral-800/80'
                                  }`}
                                >
                                  <div className="space-y-0.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className={`font-bold truncate font-mono text-xs ${isSelected ? 'text-[#FF8A5C]' : 'text-white'}`}>
                                        {repo.full_name}
                                      </span>
                                      <span
                                        className={`px-1.5 py-0.2 text-[9px] font-bold rounded font-mono shrink-0 ${
                                          repo.private ? 'bg-amber-950/80 text-amber-300' : 'bg-emerald-950/80 text-emerald-300'
                                        }`}
                                      >
                                        {repo.private ? 'PRIVATE' : 'PUBLIC'}
                                      </span>
                                    </div>
                                    {repo.description && (
                                      <p className="text-[10px] text-neutral-400 line-clamp-1">{repo.description}</p>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between pt-1.5 border-t border-neutral-900 text-[10px] text-neutral-400 font-mono">
                                    <span>
                                      branch: <strong className="text-white">{repo.default_branch || 'main'}</strong>
                                    </span>
                                    <a
                                      href={repo.html_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 text-[#FF8A5C] hover:text-white"
                                    >
                                      <span>GitHub</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>

                    {/* Target Branch & Automation Config Card */}
                    <div className="p-4 bg-neutral-900 rounded-xl space-y-4 border-none font-mono">
                      <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="text-xs font-bold text-white uppercase tracking-wider">
                            TARGET BRANCH & AUTOMATION SETTINGS
                          </span>
                        </div>
                        <span className="px-2.5 py-1 bg-emerald-950 text-emerald-300 text-[10px] font-bold rounded font-mono">
                          AUTOMATION ACTIVE
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* 1. Selected Repository */}
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-neutral-300 font-bold uppercase block flex items-center justify-between">
                            <span>1. SELECTED REPOSITORY</span>
                            <span className="text-[#FF8A5C] font-mono text-[9px]">PUBLIC & PRIVATE</span>
                          </label>
                          <input
                            type="text"
                            value={githubRepo}
                            onChange={(e) => {
                              setGithubRepo(e.target.value);
                              setGithubEnabled(true);
                            }}
                            placeholder="e.g. ritik125V/WakeUpRunner"
                            className="w-full px-3.5 py-2.5 bg-black border-none rounded-lg text-white text-xs outline-none font-mono"
                          />
                        </div>

                        {/* 2. Select Branch */}
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-neutral-300 font-bold uppercase block flex items-center justify-between">
                            <span>2. TARGET BRANCH</span>
                            <span className="text-[#FF8A5C] font-mono text-[9px]">
                              {isLoadingBranches ? 'FETCHING BRANCHES...' : 'SELECT BRANCH'}
                            </span>
                          </label>
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={githubBranch}
                              onChange={(e) => setGithubBranch(e.target.value)}
                              placeholder="main"
                              className="w-full px-3.5 py-2.5 bg-black border-none rounded-lg text-white text-xs outline-none font-mono"
                            />
                            <div className="flex items-center gap-1.5 flex-wrap max-h-24 overflow-y-auto">
                              {availableBranches.map((b) => (
                                <button
                                  key={b}
                                  type="button"
                                  onClick={() => setGithubBranch(b)}
                                  className={`px-2.5 py-1.5 text-[10px] rounded-lg font-mono border-none cursor-pointer transition-all ${
                                    githubBranch === b
                                      ? 'bg-[#FF6C37] text-white font-bold shadow'
                                      : 'bg-black text-neutral-400 hover:text-white hover:bg-neutral-800'
                                  }`}
                                >
                                  {b}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Email Alerts & Auto-Scan Buttons */}
                      <div className="space-y-3 pt-3 border-t border-neutral-800">
                        <div className="space-y-1">
                          <label className="text-[10px] text-[#FF8A5C] uppercase font-bold block flex items-center gap-1">
                            <Key className="w-3 h-3 text-[#FF6C37]" /> Commit Execution Report Email
                          </label>
                          <input
                            type="email"
                            value={notificationEmail}
                            onChange={(e) => setNotificationEmail(e.target.value)}
                            placeholder="e.g. dev-alerts@company.com"
                            className="w-full px-3 py-2 bg-black border-none rounded-lg text-white text-xs outline-none font-mono"
                          />
                        </div>

                        {githubRepo && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsGithubModalOpen(false);
                              handleOpenScanner();
                            }}
                            className="w-full py-2.5 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white font-bold text-xs rounded-lg border-none cursor-pointer flex items-center justify-center gap-1.5 shadow-lg transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>⚡ Scan & Auto-Import Endpoints from {githubRepo}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Advanced / Manual Webhook & Username Fetcher Collapsible */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAdvancedGithubConfig(!showAdvancedGithubConfig)}
                        className="text-[11px] font-bold text-neutral-400 hover:text-[#FF8A5C] transition-colors bg-transparent border-none cursor-pointer flex items-center gap-1 font-mono"
                      >
                        <span>{showAdvancedGithubConfig ? '▲ Hide Advanced Manual Webhook & PAT Options' : '▼ Show Advanced Manual Webhook & PAT Options'}</span>
                      </button>

                      {showAdvancedGithubConfig && (
                        <div className="mt-3 p-4 bg-neutral-900 rounded-xl space-y-4 border-none">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Column 1: PAT Fetcher */}
                            <div className="space-y-3">
                              <label className="text-[10px] text-neutral-400 font-bold uppercase block">
                                GitHub Username or Personal Access Token (PAT)
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={githubUserOrToken}
                                  onChange={(e) => setGithubUserOrToken(e.target.value)}
                                  placeholder="Username or ghp_xxx..."
                                  className="flex-1 px-3 py-2 bg-black border-none rounded-lg text-white text-xs outline-none font-mono min-w-0"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleFetchGithubRepos()}
                                  disabled={isFetchingRepos || !githubUserOrToken.trim()}
                                  className="px-3.5 py-2 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white font-bold text-xs rounded-lg border-none cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                                >
                                  {isFetchingRepos ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                                  Fetch
                                </button>
                              </div>
                            </div>

                            {/* Column 2: Webhook Payload URL Box */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[10px] font-bold text-neutral-300">
                                <span>UNIFIED WEBHOOK PAYLOAD URL</span>
                                <span className="text-emerald-400">JSON</span>
                              </div>
                              <div className="flex items-center gap-2 bg-black p-2 rounded-lg border-none">
                                <code className="text-[11px] text-[#FF8A5C] truncate flex-1 font-mono">
                                  {getBackendWebhookUrl(githubSecretToken || workflow?.githubSecretToken || 'secret-token')}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const url = getBackendWebhookUrl(githubSecretToken || workflow?.githubSecretToken || '');
                                    navigator.clipboard.writeText(url);
                                    setCopiedWebhookUrl(true);
                                    setTimeout(() => setCopiedWebhookUrl(false), 2000);
                                  }}
                                  className="px-3 py-1 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white rounded font-bold text-xs border-none cursor-pointer shrink-0 flex items-center gap-1"
                                >
                                  {copiedWebhookUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                  <span>{copiedWebhookUrl ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Render Error Callout if fetch failed */}
                          {repoFetchError && (
                            <div className="p-3 bg-red-950/40 text-red-300 rounded-lg text-xs font-mono border-none">
                              ❌ {repoFetchError}
                            </div>
                          )}

                          {/* Fetched Repositories Picker List */}
                          {fetchedRepos.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-neutral-800">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-neutral-300 uppercase">
                                  Select Repository ({fetchedRepos.length} found)
                                </span>
                                <input
                                  type="text"
                                  value={repoSearchQuery}
                                  onChange={(e) => setRepoSearchQuery(e.target.value)}
                                  placeholder="Filter repositories..."
                                  className="px-2.5 py-1 bg-black border-none rounded text-white text-xs outline-none font-mono w-48"
                                />
                              </div>

                              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 font-mono">
                                {fetchedRepos
                                  .filter((r) => r.full_name.toLowerCase().includes(repoSearchQuery.toLowerCase()))
                                  .map((repo) => {
                                    const isSelected = githubRepo === repo.full_name;
                                    return (
                                      <div
                                        key={repo.id}
                                        onClick={() => handleSelectRepoAndFetchBranches(repo)}
                                        className={`p-2.5 rounded-lg cursor-pointer transition-all flex items-center justify-between text-xs ${
                                          isSelected
                                            ? 'bg-[#FF6C37]/15 text-white font-bold'
                                            : 'bg-black hover:bg-neutral-950 text-neutral-300'
                                        }`}
                                      >
                                        <div className="space-y-0.5 truncate flex-1 pr-2">
                                          <div className="flex items-center gap-2">
                                            <span className="text-[#FF8A5C] font-bold truncate">{repo.full_name}</span>
                                            <span className={`px-1.5 py-0.2 text-[9px] rounded font-mono ${repo.private ? 'bg-amber-950/80 text-amber-300' : 'bg-emerald-950/80 text-emerald-300'}`}>
                                              {repo.private ? 'PRIVATE' : 'PUBLIC'}
                                            </span>
                                          </div>
                                          {repo.description && (
                                            <p className="text-[10px] text-neutral-400 truncate">{repo.description}</p>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span className="text-[10px] text-neutral-400 font-mono">
                                            {repo.default_branch || 'main'}
                                          </span>
                                          {isSelected ? (
                                            <span className="px-2 py-0.5 bg-emerald-600 text-white text-[10px] rounded font-bold flex items-center gap-1">
                                              <Check className="w-3 h-3" /> Selected
                                            </span>
                                          ) : (
                                            <span className="px-2 py-0.5 bg-neutral-800 text-neutral-300 hover:text-white text-[10px] rounded">
                                              Select
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                            </div>
                          )}

                          {/* Selected Repo & Branch Configuration Box */}
                          <div className="p-3 bg-black rounded-lg space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="text-[10px] text-neutral-400 uppercase font-bold block">
                                  Selected Repository
                                </label>
                                <input
                                  type="text"
                                  value={githubRepo}
                                  onChange={(e) => setGithubRepo(e.target.value)}
                                  placeholder="e.g. ritik125V/WakeUp"
                                  className="w-full px-3 py-2 bg-neutral-900 border-none rounded text-white text-xs outline-none font-mono"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] text-neutral-400 uppercase font-bold block">
                                  Target Branch
                                </label>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={githubBranch}
                                    onChange={(e) => setGithubBranch(e.target.value)}
                                    placeholder="main"
                                    className="flex-1 px-3 py-2 bg-neutral-900 border-none rounded text-white text-xs outline-none font-mono"
                                  />
                                  {['main', 'master', 'dev', 'staging'].map((b) => (
                                    <button
                                      key={b}
                                      type="button"
                                      onClick={() => setGithubBranch(b)}
                                      className={`px-2 py-2 text-[10px] rounded font-mono border-none cursor-pointer ${
                                        githubBranch === b
                                          ? 'bg-purple-600 text-white font-bold'
                                          : 'bg-neutral-800 text-neutral-400 hover:text-white'
                                      }`}
                                    >
                                      {b}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Auto-Create Webhook Button if PAT entered */}
                            {githubUserOrToken && (githubUserOrToken.startsWith('ghp_') || githubUserOrToken.startsWith('github_pat_') || githubUserOrToken.length > 25) && (
                              <div className="pt-2 border-t border-neutral-900 space-y-2">
                                <button
                                  type="button"
                                  onClick={handleAutoCreateWebhookOnGitHub}
                                  disabled={isCreatingAutoWebhook || !githubRepo}
                                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                  {isCreatingAutoWebhook ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                  Auto-Create Webhook directly on GitHub Repository via PAT
                                </button>
                                {autoWebhookMsg && (
                                  <p className="text-xs font-mono text-center text-emerald-300">{autoWebhookMsg}</p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Quick Setup Guide (Shown when Webhook is not yet active/verified) */}
                    {(!workflow?.githubEnabled || !workflow?.githubRepo) && (
                      <div className="p-4 bg-neutral-900 rounded-xl space-y-2 border-none">
                        <span className="text-xs font-bold text-white block">
                          Quick GitHub Webhook Setup Guide
                        </span>
                        <ol className="list-decimal list-inside space-y-1 text-xs text-neutral-300 leading-relaxed">
                          <li>
                            Open GitHub Repo $\rightarrow$ <strong>Settings</strong> $\rightarrow$ <strong>Webhooks</strong> $\rightarrow$ <strong>Add webhook</strong>.
                          </li>
                          <li>Paste the <strong>Payload URL</strong> copied above.</li>
                          <li>Set <strong>Content type</strong> to <code className="text-emerald-400">application/json</code> and select <strong>Just the push event</strong>.</li>
                        </ol>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: Push Simulation */}
                {githubModalTab === 'simulation' && (
                  <div className="space-y-4">
                    <div className="p-5 bg-neutral-900 rounded-xl space-y-3 border-none">
                      <div className="flex items-center gap-2 text-[#FF8A5C] font-bold text-sm">
                        <Zap className="w-4 h-4 text-amber-400" />
                        Simulate Git Push Webhook Event
                      </div>
                      <p className="text-neutral-400 text-xs leading-relaxed">
                        Test your workflow execution against simulated Git push events in real-time. This sends a mock GitHub push payload to verify step execution without pushing commits to GitHub.
                      </p>

                      <div className="p-3 bg-black rounded-lg space-y-2 font-mono text-xs border-none">
                        <div className="flex items-center justify-between text-neutral-400">
                          <span>Simulated Repo:</span>
                          <span className="text-white font-bold">{githubRepo || 'ritik125V/WakeUp'}</span>
                        </div>
                        <div className="flex items-center justify-between text-neutral-400">
                          <span>Target Branch:</span>
                          <span className="text-emerald-400 font-bold">{githubBranch || 'main'}</span>
                        </div>
                        <div className="flex items-center justify-between text-neutral-400">
                          <span>Event Payload:</span>
                          <span className="text-purple-300 font-bold">ref: refs/heads/{githubBranch || 'main'}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleSimulateGitPush}
                        disabled={isSimulatingPush}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg border-none cursor-pointer flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 transition-colors"
                      >
                        {isSimulatingPush ? (
                          <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        ) : (
                          <Zap className="w-4 h-4 fill-current text-white" />
                        )}
                        Dispatch Git Push Webhook Simulation
                      </button>

                      {pushSimResult && (
                        <div className="p-4 bg-black rounded-xl space-y-2 border-none">
                          <span className="text-xs font-bold text-emerald-400 block">Simulation Telemetry Output:</span>
                          <pre className="text-xs font-mono text-neutral-200 whitespace-pre-wrap leading-relaxed">
                            {pushSimResult}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: Repo Endpoint Scanner */}
                {githubModalTab === 'scanner' && (
                  <div className="space-y-4">
                    <div className="p-5 bg-neutral-900 rounded-xl space-y-3 border-none">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-purple-300 font-bold text-sm">
                          <Code className="w-4 h-4 text-purple-400" />
                          GitHub Repository Code Scanner
                        </div>
                        <span className="text-[10px] text-neutral-400 font-mono">AUTOMATED ROUTE EXTRACTION</span>
                      </div>
                      <p className="text-neutral-400 text-xs leading-relaxed">
                        Scan all route files in <strong>{githubRepo || 'connected repository'}</strong> to automatically extract API endpoints (Express, NestJS, FastAPI, Next.js) and import them into this workflow.
                      </p>

                      <button
                        type="button"
                        onClick={() => {
                          setIsGithubModalOpen(false);
                          handleOpenScanner();
                        }}
                        className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-lg border-none cursor-pointer flex items-center justify-center gap-2 shadow-lg transition-colors"
                      >
                        <Sparkles className="w-4 h-4 text-white" />
                        Launch Code Endpoint Scanner for {githubRepo || 'Connected Repo'}
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 4: Commit Execution Audit & Live Webhook Delivery Hits */}
                {githubModalTab === 'history' && (
                  <div className="space-y-4">
                    {/* Section 1: Workflow Execution History */}
                    <div className="p-4 bg-neutral-900 rounded-xl space-y-3 border-none">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          <History className="w-4 h-4 text-cyan-400" /> Workflow Execution Runs ({pastRuns.length})
                        </span>
                        <button
                          type="button"
                          onClick={loadPastRuns}
                          disabled={loadingPastRuns}
                          className="px-2.5 py-1 bg-black text-neutral-300 hover:text-white rounded text-[10px] font-bold border-none cursor-pointer flex items-center gap-1"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingPastRuns ? 'animate-spin' : ''}`} />
                          Refresh
                        </button>
                      </div>

                      {loadingPastRuns ? (
                        <div className="py-8 text-center text-neutral-400 font-mono text-xs flex items-center justify-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" /> Loading past execution runs...
                        </div>
                      ) : pastRuns.length === 0 ? (
                        <div className="py-6 text-center text-neutral-400 font-mono text-xs space-y-1">
                          <div>No past execution runs recorded yet.</div>
                          <div className="text-[10px] text-neutral-400">Trigger a push simulation or manual run to generate logs.</div>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {pastRuns.map((run) => (
                            <div
                              key={run._id}
                              className="p-3 bg-black rounded-lg border-none flex items-center justify-between gap-3 text-xs font-mono"
                            >
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    run.status === 'PASSED'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}>
                                    {run.status}
                                  </span>
                                  <span className="text-neutral-300 font-bold">
                                    {run.triggeredBy || 'Manual Run'}
                                  </span>
                                  {run.commitHash && (
                                    <span className="text-[10px] text-purple-300 font-mono">
                                      #{run.commitHash.substring(0, 7)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-neutral-400 flex items-center gap-3">
                                  <span>Passed: {run.passedSteps}/{run.totalSteps} steps</span>
                                  <span>Duration: {run.totalDurationMs}ms</span>
                                  <span>{new Date(run.executedAt).toLocaleString()}</span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => router.push(`/workflows/${workflowId}/report`)}
                                className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-850 text-[#FF8A5C] hover:text-white font-bold rounded text-xs border-none cursor-pointer flex items-center gap-1 shrink-0"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Report
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Section 2: Live Incoming Webhook Delivery Logs */}
                    <div className="p-4 bg-neutral-900 rounded-xl space-y-3 border-none">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                            <Zap className="w-4 h-4 text-emerald-400" /> Incoming Webhook HTTP Delivery Audit ({rawWebhookLogs.length})
                          </span>
                          <span className="text-[9px] px-1.5 py-0.2 bg-emerald-500/20 text-emerald-400 rounded font-mono">
                            LIVE MONGO LOGS
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={loadRawWebhookLogs}
                          disabled={loadingRawWebhookLogs}
                          className="px-2.5 py-1 bg-black text-neutral-300 hover:text-white rounded text-[10px] font-bold border-none cursor-pointer flex items-center gap-1"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingRawWebhookLogs ? 'animate-spin' : ''}`} />
                          Refresh Hits
                        </button>
                      </div>

                      {loadingRawWebhookLogs ? (
                        <div className="py-8 text-center text-neutral-400 font-mono text-xs flex items-center justify-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" /> Loading incoming webhook logs...
                        </div>
                      ) : rawWebhookLogs.length === 0 ? (
                        <div className="py-6 text-center text-neutral-400 font-mono text-xs space-y-1 bg-black p-4 rounded-lg">
                          <div className="text-amber-300 font-bold">No Webhook Hits Received Yet</div>
                          <div className="text-[10px] text-neutral-400 max-w-md mx-auto leading-relaxed">
                            GitHub servers have not reached <code className="text-purple-300">/api/workflows/github-webhook</code> yet. Verify your GitHub Webhook Payload URL or check if your local/production server host is reachable.
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {rawWebhookLogs.map((log) => (
                            <div
                              key={log._id}
                              className="p-3 bg-black rounded-lg border-none space-y-1 font-mono text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    log.status === 'SUCCESS'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : log.status === 'UNBOUND'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : log.status === 'PING'
                                      ? 'bg-cyan-500/20 text-cyan-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}>
                                    {log.status}
                                  </span>
                                  <span className="text-white font-bold">{log.repoFullName || 'Unknown Repo'}</span>
                                  <span className="text-[10px] text-purple-300">({log.branch})</span>
                                </div>
                                <span className="text-[10px] text-neutral-400">
                                  {new Date(log.receivedAt).toLocaleTimeString()}
                                </span>
                              </div>

                              <div className="text-[11px] text-neutral-300 flex items-center justify-between gap-2">
                                <span className="truncate">"{log.commitMsg || 'No commit msg'}" by @{log.author || 'github'}</span>
                                <span className="text-[10px] text-neutral-400 shrink-0">IP: {log.clientIp}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-neutral-900 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsGithubModalOpen(false);
                    handleOpenScanner();
                  }}
                  className="px-3 py-2 bg-purple-950/80 hover:bg-purple-900 text-purple-300 border-none text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  Open Code Scanner
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsGithubModalOpen(false)}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs font-bold rounded-lg border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveGithubSettings}
                    disabled={saving}
                    className="px-5 py-2 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white text-xs font-bold rounded-lg border-none cursor-pointer shadow-md disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* Code Endpoint Scanner & Auto-Step Builder Modal */}
        {isScannerModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-neutral-950 p-6 sm:p-8 rounded-2xl max-w-5xl w-full space-y-6 border-none shadow-2xl relative overflow-hidden max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-neutral-900">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FF6C37]/15 text-[#FF6C37] flex items-center justify-center font-bold">
                    <Sparkles className="w-5 h-5 text-[#FF6C37]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white tracking-wide flex items-center gap-2">
                      Code Endpoint Scanner & Step Builder
                      <span className="px-2 py-0.5 bg-[#FF6C37]/20 text-[#FF8A5C] text-[10px] rounded font-mono font-bold">AST PARSER</span>
                    </h3>
                    <span className="text-xs text-neutral-400 block mt-0.5">
                      Extract API routes from your repository or local code files and auto-import them as workflow steps
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setIsScannerModalOpen(false)}
                  className="text-neutral-400 hover:text-white border-none bg-transparent cursor-pointer p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scanner Source Tab Switcher */}
              <div className="p-1.5 bg-neutral-900 rounded-xl flex items-center gap-2 border-none">
                <button
                  type="button"
                  onClick={() => setScannerSourceTab('github')}
                  className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-bold border-none cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                    scannerSourceTab === 'github'
                      ? 'bg-[#FF6C37] text-white shadow-md'
                      : 'bg-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <GitBranch className="w-4 h-4" />
                  <span>GitHub Repository</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setScannerSourceTab('local');
                    setBaseUrlForImport('http://localhost:3000');
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-bold border-none cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                    scannerSourceTab === 'local'
                      ? 'bg-[#FF6C37] text-white shadow-md'
                      : 'bg-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <Laptop className="w-4 h-4 text-emerald-400" />
                  <span>Local Machine Files & Folders</span>
                </button>
              </div>

              {/* Local Machine Code File & Folder Picker Card */}
              {scannerSourceTab === 'local' && (
                <div className="p-5 bg-neutral-900 rounded-xl space-y-4 border-none">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <Laptop className="w-4 h-4 text-emerald-400" /> Select Local Code Files or Project Folder
                    </span>
                    <span className="text-[10px] text-[#FF8A5C] font-mono">CLIENT-SIDE AST PARSER</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Upload Individual/Multiple Files */}
                    <label className="p-6 bg-black hover:bg-neutral-950 rounded-xl cursor-pointer flex flex-col items-center justify-center gap-2.5 text-center transition-colors border-none group">
                      <Upload className="w-6 h-6 text-[#FF6C37] group-hover:scale-110 transition-transform" />
                      <div>
                        <span className="text-xs font-bold text-white block">Select Code Files</span>
                        <span className="text-[11px] text-neutral-400 block mt-0.5">Pick .ts, .js, .py, .go, .json files</span>
                      </div>
                      <input
                        type="file"
                        multiple
                        accept=".ts,.js,.py,.go,.json,.yaml,.yml,.jsx,.tsx"
                        onChange={handleLocalFilesUpload}
                        className="hidden"
                      />
                    </label>

                    {/* Upload Project Folder */}
                    <label className="p-6 bg-black hover:bg-neutral-950 rounded-xl cursor-pointer flex flex-col items-center justify-center gap-2.5 text-center transition-colors border-none group">
                      <FolderPlus className="w-6 h-6 text-emerald-400 group-hover:scale-110 transition-transform" />
                      <div>
                        <span className="text-xs font-bold text-white block">Select Entire Folder</span>
                        <span className="text-[11px] text-neutral-400 block mt-0.5">Scan all routes in a local project directory</span>
                      </div>
                      <input
                        type="file"
                        // @ts-ignore
                        webkitdirectory=""
                        multiple
                        onChange={handleLocalFilesUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Target Repository & Config Section (GitHub Mode) */}
              {scannerSourceTab === 'github' && (
                <div className="space-y-4">
                  <div className="p-5 bg-neutral-900 rounded-xl space-y-3 border-none">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] text-neutral-300 font-bold uppercase block">
                          GitHub Repository (owner/repo)
                        </label>
                        <input
                          type="text"
                          value={scannerRepoFullName}
                          onChange={(e) => setScannerRepoFullName(e.target.value)}
                          placeholder="e.g. ritik125V/WakeUp"
                          className="w-full px-3 py-2 bg-black border-none rounded-lg text-white text-xs outline-none font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-neutral-300 font-bold uppercase block">
                          Target Branch
                        </label>
                        <input
                          type="text"
                          value={scannerBranch}
                          onChange={(e) => setScannerBranch(e.target.value)}
                          placeholder="main"
                          className="w-full px-3 py-2 bg-black border-none rounded-lg text-white text-xs outline-none font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Scan Scope & File Selection */}
                  <div className="p-5 bg-neutral-900 rounded-xl space-y-4 border-none">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-[#FF8A5C]" /> Scan Scope & File Selection
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setScannerScanMode('all')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border-none cursor-pointer transition-colors ${
                            scannerScanMode === 'all'
                              ? 'bg-[#FF6C37] text-white shadow-sm'
                              : 'bg-black text-neutral-400 hover:text-white'
                          }`}
                        >
                          Auto-Scan Entire Repo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setScannerScanMode('select');
                            if (repoFilesList.length === 0) {
                              handleFetchRepoFiles();
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border-none cursor-pointer transition-colors ${
                            scannerScanMode === 'select'
                              ? 'bg-[#FF6C37] text-white shadow-sm'
                              : 'bg-black text-neutral-400 hover:text-white'
                          }`}
                        >
                          Select Specific Files
                        </button>
                      </div>
                    </div>

                    {/* Selected Files Picker Tree Explorer */}
                    {scannerScanMode === 'select' && (
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-500" />
                            <input
                              type="text"
                              value={fileSearchQuery}
                              onChange={(e) => setFileSearchQuery(e.target.value)}
                              placeholder="Filter code files (e.g. auth, api, controller)..."
                              className="w-full pl-8 pr-3 py-1.5 bg-black border-none rounded-lg text-white text-xs outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleFetchRepoFiles()}
                            disabled={isFetchingFiles}
                            className="px-3.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold rounded-lg border-none cursor-pointer shrink-0 flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {isFetchingFiles ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                            Refresh Files
                          </button>
                        </div>

                        {repoFilesList.length > 0 ? (
                          <div className="max-h-72 overflow-y-auto bg-black p-3 rounded-xl border-none space-y-1">
                            <div className="flex items-center justify-between pb-2 mb-2 text-[10px] text-neutral-400 font-mono">
                              <span className="font-bold flex items-center gap-1.5">
                                <Folder className="w-3.5 h-3.5 text-amber-400" /> REPOSITORY FILE EXPLORER
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedFilePaths(repoFilesList.map((f) => f.path))}
                                  className="text-[#FF8A5C] hover:underline border-none bg-transparent cursor-pointer font-bold"
                                >
                                  Select All
                                </button>
                                <span className="text-neutral-700">|</span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedFilePaths([])}
                                  className="text-neutral-400 hover:underline border-none bg-transparent cursor-pointer"
                                >
                                  Deselect All
                                </button>
                              </div>
                            </div>

                            {buildFileTree(repoFilesList).map((node) => (
                              <FileTreeNodeRow
                                key={node.path}
                                node={node}
                                selectedFilePaths={selectedFilePaths}
                                onToggleFile={handleToggleFile}
                                onToggleFolder={handleToggleFolder}
                                searchQuery={fileSearchQuery}
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="p-4 bg-black rounded-xl text-center text-xs text-neutral-400 font-mono">
                            Click <strong>&quot;Refresh Files&quot;</strong> above to load repository files.
                          </div>
                        )}
                        <div className="text-xs text-neutral-400">
                          Selected <span className="text-[#FF8A5C] font-bold">{selectedFilePaths.length}</span> file(s) for route extraction.
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end pt-2">
                      <button
                        type="button"
                        onClick={handleRunEndpointScanner}
                        disabled={isScanningEndpoints || !scannerRepoFullName.trim()}
                        className="px-6 py-2.5 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white font-bold text-xs rounded-xl border-none cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-50 transition-colors"
                      >
                        {isScanningEndpoints ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" /> Scanning Codebase...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 text-white" /> Run Endpoint Scanner Now
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Status Feedback Message */}
              {scannerStatusMsg && (
                <div
                  className={`p-3.5 rounded-xl text-xs font-mono font-bold flex items-center justify-between border-none ${
                    scannerStatusMsg.type === 'success'
                      ? 'bg-emerald-950/90 text-emerald-300'
                      : 'bg-red-950/90 text-red-300'
                  }`}
                >
                  <span>{scannerStatusMsg.text}</span>
                  <button
                    type="button"
                    onClick={() => setScannerStatusMsg(null)}
                    className="text-neutral-400 hover:text-white bg-transparent border-none cursor-pointer p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Scanned Endpoints Preview Results Section */}
              {scannedEndpoints.length > 0 && (
                <div className="space-y-4 p-5 bg-neutral-900 rounded-xl border-none">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Detected Endpoints ({scannedEndpoints.length})
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setSelectedEndpointIndexes(scannedEndpoints.map((_, i) => i))}
                        className="text-purple-400 hover:underline border-none bg-transparent cursor-pointer font-bold"
                      >
                        Select All
                      </button>
                      <span className="text-neutral-600">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedEndpointIndexes([])}
                        className="text-neutral-400 hover:underline border-none bg-transparent cursor-pointer"
                      >
                        Deselect All
                      </button>
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                    {scannedEndpoints.map((ep, idx) => {
                      const isSelected = selectedEndpointIndexes.includes(idx);
                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedEndpointIndexes((prev) => prev.filter((i) => i !== idx));
                            } else {
                              setSelectedEndpointIndexes((prev) => [...prev, idx]);
                            }
                          }}
                          className={`p-3.5 rounded-xl border-none cursor-pointer transition-colors space-y-2 select-none ${
                            isSelected ? 'bg-black text-white' : 'bg-neutral-950 text-neutral-400 hover:bg-neutral-900'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-3 overflow-hidden">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}}
                                className="rounded border-none accent-purple-600 cursor-pointer"
                              />
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${getMethodBadgeStyle(ep.method)}`}>
                                {ep.method}
                              </span>
                              <span className="font-mono text-xs font-bold text-white truncate">{ep.path}</span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2 py-0.5 bg-neutral-900 text-neutral-400 text-[10px] rounded font-mono">
                                {ep.framework}
                              </span>
                              <span className="text-[10px] text-neutral-500 font-mono">
                                Line {ep.line} in {ep.sourceFile.split('/').pop()}
                              </span>
                            </div>
                          </div>

                          {ep.suggestedBody && (
                            <div className="pl-7">
                              <pre className="p-2.5 bg-neutral-900 text-emerald-300 rounded-lg text-[10px] font-mono overflow-x-auto max-h-24">
                                {ep.suggestedBody}
                              </pre>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Import Step Target Configuration */}
                  <div className="p-4 bg-black rounded-xl space-y-4 border-none">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-neutral-300 font-bold uppercase block">
                          Base Host URL for Scanned Steps
                        </label>
                        <input
                          type="text"
                          value={baseUrlForImport}
                          onChange={(e) => setBaseUrlForImport(e.target.value)}
                          placeholder="e.g. http://localhost:5000 or https://api.myapp.com"
                          className="w-full px-3 py-2 bg-neutral-900 border-none rounded-lg text-white text-xs outline-none font-mono"
                        />
                        <div className="flex items-center gap-1.5 flex-wrap pt-1 select-none">
                          <span className="text-[10px] text-neutral-400">Quick Ports:</span>
                          {['http://localhost:3000', 'http://localhost:5000', 'http://localhost:8000', 'http://localhost:8080'].map((url) => (
                            <button
                              key={url}
                              type="button"
                              onClick={() => setBaseUrlForImport(url)}
                              className="px-2 py-0.5 bg-neutral-900 hover:bg-neutral-800 text-purple-300 text-[10px] rounded border-none cursor-pointer font-mono"
                            >
                              {url.replace('http://', '')}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between p-3 bg-neutral-900 rounded-xl self-end">
                        <span className="text-xs text-neutral-300 font-bold">
                          Replace Existing Steps
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplaceExistingSteps(!replaceExistingSteps)}
                          className={`w-10 h-5 rounded-full p-0.5 transition-colors border-none cursor-pointer ${
                            replaceExistingSteps ? 'bg-purple-600' : 'bg-neutral-800'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white transition-transform ${
                              replaceExistingSteps ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-neutral-400 text-xs">
                        Selected <strong className="text-purple-300">{selectedEndpointIndexes.length}</strong> of {scannedEndpoints.length} endpoint(s)
                      </span>

                      <button
                        type="button"
                        onClick={handleImportSelectedEndpoints}
                        disabled={isImportingSteps || selectedEndpointIndexes.length === 0}
                        className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl border-none cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-50"
                      >
                        {isImportingSteps ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Zap className="w-4 h-4 text-purple-200" />
                        )}
                        Import Selected as Workflow Steps
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex items-center justify-end pt-3 border-t border-neutral-900">
                <button
                  type="button"
                  onClick={() => setIsScannerModalOpen(false)}
                  className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs font-bold rounded-lg border-none cursor-pointer"
                >
                  Close Scanner
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Spec Import Modal */}
      <AiSpecImportModal
        isOpen={isAiSpecModalOpen}
        onClose={() => setIsAiSpecModalOpen(false)}
        onImport={handleImportAiSpec}
      />

      {/* SAVED RUN HISTORY MODAL DRAWER */}
      <AnimatePresence>
        {isRunHistoryOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm font-mono">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-3xl p-6 bg-neutral-950 rounded-2xl space-y-4 shadow-2xl border-none max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-purple-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Execution Run History</h3>
                    <p className="text-[11px] text-neutral-400">Past executions saved in database (including automated GitHub push triggers)</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsRunHistoryOpen(false)}
                  className="p-1 hover:bg-neutral-900 rounded text-neutral-400 hover:text-white border-none cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingPastRuns ? (
                <div className="p-12 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-purple-400" /> Loading execution run history...
                </div>
              ) : pastRuns.length === 0 ? (
                <div className="p-12 text-center text-xs text-neutral-500 bg-neutral-900/40 rounded-xl">
                  No past execution run reports recorded in database yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {pastRuns.map((run) => (
                    <div
                      key={run._id}
                      className="p-4 bg-neutral-900/80 hover:bg-neutral-900 rounded-xl space-y-2 border border-white/5 transition-all text-xs"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          {run.summary?.overallStatus === 'success' ? (
                            <span className="px-2.5 py-0.5 bg-emerald-950 text-emerald-400 text-[10px] font-bold rounded flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" /> PASSED
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 bg-red-950 text-red-400 text-[10px] font-bold rounded flex items-center gap-1">
                              <XCircle className="w-3 h-3 text-red-400" /> FAILED
                            </span>
                          )}

                          {run.triggerSource === 'github_commit' ? (
                            <span className="px-2 py-0.5 bg-purple-950 text-purple-300 text-[10px] font-bold rounded flex items-center gap-1">
                              <GitBranch className="w-3.5 h-3.5 text-purple-400" /> GitHub Webhook
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-neutral-800 text-neutral-300 text-[10px] font-bold rounded">
                              {run.triggerSource || 'Manual'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-neutral-400 text-[11px]">
                          <span><Zap className="w-3 h-3 text-amber-400 inline" /> {run.summary?.totalTimeMs || 0}ms</span>
                          <span>{new Date(run.createdAt).toLocaleString()}</span>
                          <button
                            onClick={() => {
                              setIsRunHistoryOpen(false);
                              router.push(`/workflows/${workflowId}/report`);
                            }}
                            className="px-3 py-1 bg-[#FF6C37] hover:bg-[#FF8A5C] text-white font-bold text-[11px] rounded transition-all cursor-pointer border-none shadow-sm"
                          >
                            Open Report Page
                          </button>
                        </div>
                      </div>

                      {run.commitInfo?.commitMsg && (
                        <div className="text-[11px] text-neutral-300 flex items-center gap-2 pt-1 border-t border-neutral-800/60">
                          <GitCommit className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          <span className="truncate">&quot;{run.commitInfo.commitMsg}&quot;</span>
                          {run.commitInfo?.author && (
                            <span className="text-neutral-500 text-[10px]">by {run.commitInfo.author}</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

