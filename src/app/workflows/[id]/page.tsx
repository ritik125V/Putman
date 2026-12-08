'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { m, AnimatePresence } from 'framer-motion';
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
  fetchGithubRepoFiles,
  scanGithubRepoEndpoints,
  importScannedEndpointsToWorkflow,
  IScannedEndpoint,
  WorkflowData,
  IWorkflowStepData,
  IWorkflowVariableExtract,
} from '@/lib/api';
import { ApiResponseDrawer } from '@/components/ApiResponseDrawer';
import { JsonColorViewer } from '@/components/JsonColorViewer';
import { JsonCodeEditor } from '@/components/JsonCodeEditor';
import { StepRequestTabs } from '@/features/workflow-editor/components/tabs';
import { SplitPaneResizer } from '@/components/SplitPaneResizer';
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

  // Pre-Flight & Auth Modal state
  const [isPreflightOpen, setIsPreflightOpen] = useState<boolean>(false);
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

  // Postman Split-Pane Draggable Resizer State (Modularized via SplitPaneResizer with cursor-row-resize & handleMouseDownResizer)
  const [responsePanelHeight, setResponsePanelHeight] = useState<number>(280);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const handleMouseDownResizer = undefined;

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
  }, [workflow, loading]);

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

  // Endpoint Scanner Modal State
  const [isScannerModalOpen, setIsScannerModalOpen] = useState<boolean>(false);
  const [scannerRepoFullName, setScannerRepoFullName] = useState<string>('');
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
  const [scannerSourceTab, setScannerSourceTab] = useState<'github' | 'local'>('local');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isUrlDropdownOpen, setIsUrlDropdownOpen] = useState<boolean>(false);
  // Bulk Base URL Override State (Frontend Only)
  const [globalBaseUrl, setGlobalBaseUrl] = useState<string>('http://localhost:5000');
  const [isBaseUrlPopoverOpen, setIsBaseUrlPopoverOpen] = useState<boolean>(false);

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
    setIsScannerModalOpen(true);
    if (scannerRepoFullName.trim()) {
      handleFetchRepoFiles(scannerRepoFullName, scannerBranch);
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

  const handleFetchRepoFiles = async (overrideRepo?: string, overrideBranch?: string) => {
    const targetRepo = (overrideRepo !== undefined ? overrideRepo : scannerRepoFullName).trim();
    const targetBranch = (overrideBranch !== undefined ? overrideBranch : scannerBranch).trim() || 'main';

    if (!targetRepo) {
      setScannerStatusMsg({ type: 'error', text: 'Please enter a public GitHub repository (owner/repo or URL)' });
      return;
    }
    try {
      setIsFetchingFiles(true);
      setScannerStatusMsg(null);
      const res = await fetchGithubRepoFiles({
        repoFullName: targetRepo,
        branch: targetBranch,
      });
      setRepoFilesList(res.files || []);
      setScannerStatusMsg({ type: 'success', text: `Fetched ${res.count} candidate code files from public repository.` });
    } catch (err: any) {
      console.error('Failed to fetch repo files:', err);
      setScannerStatusMsg({ type: 'error', text: err?.message || 'Failed to list public repository files' });
    } finally {
      setIsFetchingFiles(false);
    }
  };

  const handleRunEndpointScanner = async () => {
    if (!scannerRepoFullName.trim()) {
      setScannerStatusMsg({ type: 'error', text: 'Please enter a public GitHub repository (owner/repo or URL)' });
      return;
    }
    try {
      setIsScanningEndpoints(true);
      setScannerStatusMsg(null);
      const targetFiles = scannerScanMode === 'select' && selectedFilePaths.length > 0 ? selectedFilePaths : undefined;
      const res = await scanGithubRepoEndpoints({
        repoFullName: scannerRepoFullName,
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
      setScannerStatusMsg({ type: 'error', text: err?.message || 'Failed to scan endpoints' });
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
    const handleOpenScannerEvent = () => handleOpenScanner();
    const handleOpenAuthPresets = () => setIsAuthModalOpen(true);
    const handleExportJsonEvent = () => handleExportWorkflowJSON();

    window.addEventListener('putman:open-base-url', handleOpenBaseUrl);
    window.addEventListener('putman:open-scanner', handleOpenScannerEvent);
    window.addEventListener('putman:open-auth-presets', handleOpenAuthPresets);
    window.addEventListener('putman:export-json', handleExportJsonEvent);

    return () => {
      window.removeEventListener('putman:open-base-url', handleOpenBaseUrl);
      window.removeEventListener('putman:open-scanner', handleOpenScannerEvent);
      window.removeEventListener('putman:open-auth-presets', handleOpenAuthPresets);
      window.removeEventListener('putman:export-json', handleExportJsonEvent);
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

  // Keyboard shortcut ⌘↵ / Ctrl+↵ (dispatched by the global CommandPalette) -> "Test Step Now"
  const testStepShortcutRef = useRef({ run: handleTestSingleStep, busy: isSingleTesting });
  testStepShortcutRef.current = { run: handleTestSingleStep, busy: isSingleTesting };
  useEffect(() => {
    const onTestCurrentStep = () => {
      const { run, busy } = testStepShortcutRef.current;
      if (!busy) run();
    };
    window.addEventListener('putman:test-current-step', onTestCurrentStep);
    return () => window.removeEventListener('putman:test-current-step', onTestCurrentStep);
  }, []);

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
                    <m.div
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
                    </m.div>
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
              title="Test Step Now (⌘↵ / Ctrl+↵)"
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

          {/* 3. REQUEST SECTION CONTAINER (Modular Postman Workspace) */}
          <StepRequestTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
            step={currentStep}
            onUpdateStep={updateCurrentStep}
            onSyncParams={syncParamsToUrl}
            hasPreviousCookieCapture={anyPreviousCookieCapture}
          />

          {/* Postman Horizontal Split-Pane Drag Resizer Handle */}
          <SplitPaneResizer
            responsePanelHeight={responsePanelHeight}
            onHeightChange={setResponsePanelHeight}
            containerRef={workspaceRef}
          />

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
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <m.div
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
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Predefined Auth Step Helpers Modal */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <m.div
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
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Interactive Google / OAuth Login Screen Modal */}
      <AnimatePresence>
        {isOAuthPopupOpen && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <m.div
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
                  <m.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] rounded-xl font-bold flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Selected {oauthSelectedAccount}! Credentials & Token bound to step.</span>
                  </m.div>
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
            </m.div>
          </m.div>
        )}

        {/* Code Endpoint Scanner & Auto-Step Builder Modal */}
        {isScannerModalOpen && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 font-mono text-xs"
          >
            <m.div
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
                  <Globe className="w-4 h-4" />
                  <span>Public Repository</span>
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
                  <span>Local Files &amp; Folders</span>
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
                          Public GitHub Repository (owner/repo or URL)
                        </label>
                        <input
                          type="text"
                          value={scannerRepoFullName}
                          onChange={(e) => setScannerRepoFullName(e.target.value)}
                          placeholder="e.g. expressjs/express or https://github.com/owner/repo"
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
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

