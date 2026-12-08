# 🏛️ Putman Core Services Architecture & Modularization Specification

> **Official Engineering Reference & Service Decoupling Guide**  
> *Version:* `1.0.0`  
> *Target System:* `WakeUpRunner` (Website)  
> *Purpose:* Modular service definition allowing each core capability to be understood, developed, tested, and scaled independently.

---

## Table of Contents
1. [Architecture Philosophy & Service Isolation Model](#1-architecture-philosophy--service-isolation-model)
2. [Service 1: AutoSave & Storage Service](#service-1-autosave--storage-service)
3. [Service 2: Single Step Execution Service](#service-2-single-step-execution-service)
4. [Service 3: Workflow Orchestration & Run Flow Service](#service-3-workflow-orchestration--run-flow-service)
5. [Service 4: Scale & High-Concurrency Benchmark Service](#service-4-scale--high-concurrency-benchmark-service)
6. [Service 5: Session, Cookies & Variables Service](#service-5-session-cookies--variables-service)
7. [Service 6: Code Parser & Endpoint Discovery Service](#service-6-code-parser--endpoint-discovery-service)
8. [Service 7: Telemetry, PDF Reporting & JSON Viewer Service](#service-7-telemetry-pdf-reporting--json-viewer-service)
9. [Workflow Editor & Interactive Workspace UI Architecture](#8-workflow-editor--interactive-workspace-ui-architecture)
10. [Service Independence & Interface Matrix](#9-service-independence--interface-matrix)

---

## 1. Architecture Philosophy & Service Isolation Model

To prevent regressions, UI locking issues, and tangled dependencies, every capability in `WakeUpRunner` is defined as an **independent service** adhering to the following rules:

1. **Single Responsibility**: Each service manages one logical domain (e.g., storage, single execution, benchmark, etc.).
2. **Explicit Public Interface**: Services expose strict TypeScript contracts. Internal implementation details (e.g. LocalStorage keys or Web Worker setup) are not leaked into React components.
3. **Decoupled State**: Services do not mutate global UI state directly; they communicate via functional return values or event emitters.
4. **Independent Testability**: Every service must be verifiable via standalone unit tests without booting the full Next.js application.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PUTMAN CORE SERVICES MAP                        │
└────────────────────────────────────────────────────────────────────────┘

     [Service 1: AutoSave & Storage] ◄───► [Service 5: Session & Cookies]
                   ▲                                    ▲
                   │                                    │
     [Service 2: Step Execution]     ◄───► [Service 3: Workflow Runner]
                   │
                   ▼
     [Service 4: Scale Test Engine]  ◄───► [Service 7: Telemetry & Viewer]
                   ▲
                   │
     [Service 6: Code Discovery]
```

---

## Service 1: AutoSave & Storage Service (MongoDB ObjectId Standard)

### 📌 Role & Responsibility
Manages all local-first persistence, sanitized blueprints, carried secret separation, autosave debouncing, and optional cloud synchronization using a deterministic **MongoDB-style ObjectId / Putman ID** identity system.

### 🔑 Identity Model: MongoDB ObjectId Architecture
To guarantee 100% data integrity, eliminate shifting IDs, and prepare for frictionless cloud sync:
1. **Workflow ID (`workflowId` / `_id`)**: Every registered workflow receives a unique 24-character hexadecimal MongoDB-compliant ObjectId (e.g., `671c4a18f29d3c4e5a001a1b`).
2. **API ID (`apiId`)**: Every registered API step inside a workflow receives its own immutable, unique 24-character ObjectId (e.g., `671c4a20f29d3c4e5a001a1c`).
3. **Key-Value Pair Association**: Every `apiId` has an API configuration and its associated key-value pairs (headers, query parameters, body payload) permanently keyed by `${workflowId}::${apiId}`.

### 📂 Modular Architecture & File Boundaries
The storage service is partitioned into domain-specific submodules under `src/services/storage/`:
- **Unified Facade**: `src/lib/workflowLocalStorage.ts` (100% backward-compatible proxy re-exporting from `@/services/storage`)
- **Core Storage Package**: `src/services/storage/`
  - `types.ts`: Storage schemas, constants, and container contracts
  - `objectId.ts`: Deterministic 24-hex MongoDB ObjectId generator (`generateObjectId`) & validator (`isValidObjectId`)
  - `blueprintSanitizer.ts`: Value-stripping sanitizer for blueprints (`stripValuesFromPayload`, `sanitizeUrlAndQueryParams`, `sanitizeWorkflowConfiguration`)
  - `carriedStore.ts`: Concrete secret & parameter store (`wakeup_local_api_data_v1`, `syncCarriedDataForWorkflow`, `hydrateWorkflowWithCarriedData`)
  - `runReports.ts`: Execution history manager (`wakeup_local_runs_*`, `saveLocalRunReport`, `getLocalRunHistory`)
  - `runtimeVariables.ts`: Live interactive session variables & cookie jar (`wakeup_local_variables_v1`)
  - `workflowStore.ts`: High-level workflow CRUD operations (`saveLocalWorkflow`, `getLocalWorkflows`, `getLocalWorkflowById`, migrations, import/export)
  - `index.ts`: Public API export barrier
- **API Bridge**: `src/lib/api.ts` (Thin CRUD routing bridge)
- **Storage Keys**:
  - `wakeup_local_workflows_v1`: Sanitized API blueprints (keys preserved, values converted to empty placeholders, immutable `workflowId` and `apiId` preserved).
  - `wakeup_local_api_data_v1`: Concrete carried key-values (headers, query parameters, request body payloads) keyed by `${workflowId}::${apiId}`.
  - `wakeup_local_runs_${id}`: Up to 20 historical execution reports per workflow.

### 📥 Inputs / 📤 Outputs
- **Input**: Complete or partial `WorkflowData` with live user inputs.
- **Output**: Persisted sanitized blueprint + synchronized carried store; hydrated `WorkflowData` for UI and runner.

### 🔒 Isolation & Integrity Guardrails
1. **Strictly Read-Only Load Pipeline**: Read operations such as `getLocalWorkflows()` and `getLocalWorkflowById(id)` must never mutate or write to LocalStorage, preventing accidental data erasure during hydration or page refreshes.
2. **Defensive Carried Store Preservation**: In `syncCarriedDataForWorkflow`, if an incoming step payload contains empty placeholder values (`""`), any existing non-empty carried values in `wakeup_local_api_data_v1` are strictly preserved rather than overwritten.
3. **Synchronous React State Propagation**: Components calling `saveLocalWorkflow` (e.g. `persistWorkflowState` in the editor) must immediately set their React state to the returned hydrated workflow instance to maintain stable `workflowId` and `apiId` references across all sub-components.
4. **Zero Direct LocalStorage Access**: Components must never directly manipulate `localStorage.getItem('wakeup_local_...')`. All read/write operations funnel through:
- `saveLocalWorkflow(data)`
- `getLocalWorkflowById(id)`
- `getLocalWorkflows()`
- `deleteLocalWorkflow(id)`

---

## Service 2: Single Step Execution Service

### 📌 Role & Responsibility
Executes an individual HTTP step natively with dynamic variable interpolation, cookie injection, status assertions, and telemetry collection.

### 📂 File Locations & Boundaries
- Routing Gateway: `src/core/engine/runnerClient.ts` (`executeStepClient`)
- Execution Engine: `src/core/engine/runnerEngine.ts` (`executeSingleStep`)
- Contracts: `src/core/engine/types.ts` (`IStepLogTelemetry`, `IWorkflowStepData`)

### 🌐 Dual Routing Pipeline (Website)
For the website, exactly **two** execution paths exist (extension / bypass mode is disabled):
1. **Direct Browser Loopback (Localhost & Private Subnets)**: If the target URL points to `127.0.0.1`, `localhost`, `0.0.0.0`, or private IP ranges, the browser executes the call directly (`executeSingleStep`) with 0 external network hops.
2. **Putman Edge Runner (Public APIs)**: If the target is a public internet API, the request routes through the Putman Cloudflare Edge Runner (`https://run.putman.r8r.in/api/execute-step`), falling back to direct browser execution if the edge proxy is unreachable.
*(Note: On Putman Desktop, requests route strictly via the native Rust Tokio core engine.)*

### 📥 Inputs / 📤 Outputs
- **Input**: `step: IWorkflowStepData`, `variablesContext: Record<string, string>`, `cookiesContext: Record<string, string>`.
- **Output**: `IStepLogTelemetry` (status code, latency, headers, response body, captured cookies, extracted variables).

---

## Service 3: Workflow Orchestration & Run Flow Service

### 📌 Role & Responsibility
Executes full multi-step workflow journeys in order, carrying forward cookies and extracted variables between steps, handling skipped steps, and aggregating execution summaries.

### 📂 File Locations & Boundaries
- Engine: `src/core/engine/runnerEngine.ts` (`executeFlowClient`)
- Client Hook: `src/features/workflow-editor/hooks/useWorkflowRunner.ts`
- Reports: `src/lib/pdfReportGenerator.ts`

### 🔄 Execution Flow
```
Step 1 ──► [Capture Set-Cookie / Extract Vars] ──► Inject into Jar
                                                          │
Step 2 ◄── Inject {{vars}} & Cookie Header ───────────────┘
```
1. Evaluates step status against `expectedStatusCode`.
2. Extracts variables using JSONPath expressions (`extractVariables`).
3. Updates `liveCookieJar` from `Set-Cookie` headers.
4. Streams real-time progress callbacks (`onStepCompleted`).
5. Generates final `IWorkflowRunSummary`.

---

## Service 4: Scale & High-Concurrency Benchmark Service

### 📌 Role & Responsibility
Executes high-concurrency load and scale tests against single endpoints or workflow flows, generating real-time throughput, latency percentiles (p50, p90, p95, p99), error rates, and historical benchmark diffs.

### 📂 File Locations & Boundaries
- Page & Dashboard: `src/app/workflows/[id]/scale-test/page.tsx`
- Web Multi-Worker Engine: `src/lib/scaleWorker.ts`
- Native Rust Tauri / Tokio Engine Bridge: `src/lib/tauriBridge.ts`
- Benchmark Storage: `putman_scale_benchmarks_v1`

### 📊 Capabilities & UI Design
- **Engine**: On the website, executes via multi-threaded Web Workers (`scaleWorker.ts`) emulating realistic browser traffic with 0 external dependencies. On desktop, executes via native Rust raw OS sockets (`tauriBridge.ts` / `scale_runner.rs`) with AutoCannon-grade precision. There is no server-side scale endpoint on the website (the legacy `/api/scale-test/run|stop` client path was removed as dead code).
- **Environment Distinction & Notice Banner**: On the web version, a prominent notice banner directly below the header informs users that browser tests are subject to sandbox queue limits and thread scheduling, providing a direct CTA to download Putman Desktop for 100% wire-accurate load testing. The header keeps a clean layout without duplicate download buttons, reserving the `Native OS Sockets (AutoCannon Engine)` indicator strictly for desktop execution.
- **Internal Loopback Socket Rotation**: Silently rotates Web Workers across local interfaces (`127.0.0.1`–`127.0.0.8`) to bypass the browser's 6-socket pool limit automatically without cluttering the UI with misleading sharding badges.
- **Scrollable Configuration**: Modal dialog features a responsive scrollable container (`max-h-[85vh] overflow-y-auto`).
- **Metrics Computed**: Latency distribution (Min, Mean, p50, p90, p95, p99, Max), RPS, Error %, Throughput (MB/s).
- **Historical Comparison**: Baseline pinning (`markAsBaseline`), previous run overlay, Grafana-style visual telemetry graphs.

---

## Service 5: Session, Cookies & Variables Service

### 📌 Role & Responsibility
Maintains runtime state across execution sessions: active cookie jars, environment variables, interpolated tokens, and OAuth tokens.

### 📂 File Locations & Boundaries
- Storage Key: `wakeup_local_variables_v1`
- Utilities: `src/lib/workflowLocalStorage.ts` (`getLocalVariablesStore`, `saveLocalVariablesStore`)
- UI Context: `src/features/workflow-editor/context/WorkflowVariablesContext.tsx`

### 🔑 Key Responsibilities
- Separates transient interactive session cookies from persistent workflow definitions.
- Provides `interpolateVariables(template, dict)` utility supporting `{{varName}}` bracket expressions.
- Prevents cross-step cookie leakage when `carryCookies: false` is configured.
- **Desktop Rust Engine Parity**: On Putman Desktop, `PutmanDesktop/rust_core/src/api_runner.rs` natively intercepts all `Set-Cookie` headers via `response.headers().get_all(reqwest::header::SET_COOKIE)` without overwriting, returns a structured `captured_cookies` dictionary in `NativeStepResult`, and merges carried cookies into outgoing requests with deduplication.

---

## Service 6: AI Agent Tiny URL Import & Endpoint Discovery Service

### 📌 Role & Responsibility
Provides exactly three streamlined onboarding mechanisms for Putman workflows:
1. **AI Agent Tiny URL Import**: AI agents post generated workflow JSON to `/api/import/tiny` (via `POST` JSON body or `GET ?workflow=...` query), which Brotli-compresses and AES-256-GCM encrypts the payload, issuing a short clickable `/i/<id>` Tiny URL that decrypts and previews on click.
   - **Abuse limits**: inbound payloads (POST body or `?workflow=` query) are capped at **256 KB** (HTTP `413` beyond that), and the in-memory short-ID cache evicts oldest entries beyond 1000 (same cap as the on-disk store).
   - **Privacy note**: the codec key falls back to a public default when `PUTMAN_TINY_SECRET` is unset, so treat Tiny URLs as shareable links, not secret storage — never embed live tokens in workflows you share.
2. **Local Files & Folders Scanner**: Scans uploaded project files/folders in the browser using AST & regex parsers.
3. **Public Repository Scanner**: Fetches public repository trees via GitHub's unauthenticated REST API and extracts endpoints client-side without requiring GitHub account OAuth or webhooks.

### 📂 File Locations & Boundaries
- Tiny Codec & Endpoint: `src/lib/tinyWorkflowCodec.ts`, `src/app/api/import/tiny/route.ts`, `src/app/i/[id]/page.tsx`
- AI Agent Prompt & View: `src/lib/aiAgentImport.ts`, `src/components/WorkflowImportView.tsx`, `src/features/workflow-editor/components/AIAgentImportModal.tsx`
- AST & Regex Parsers: `src/lib/codeParser.ts`, `src/lib/api.ts` (`fetchGithubRepoFiles`, `scanGithubRepoEndpoints`, `importScannedEndpointsToWorkflow`)
- Supported Frameworks:
  - Express.js (`app.get`, `router.post`)
  - FastAPI / Flask (`@app.get`, `@router.post`)
  - Django (`path('api/...', ...)`)
  - Spring Boot (`@GetMapping`, `@PostMapping`)
  - Next.js App & Pages Router API routes

---

## Service 7: Telemetry, PDF Reporting & JSON Viewer Service

### 📌 Role & Responsibility
High-performance visual inspection of request and response payloads, syntax tokenization, collapsible tree rendering, and executive PDF generation.

### 📂 File Locations & Boundaries
- Postman Syntax Highlighter: `src/components/JsonColorViewer.tsx`
- Response Drawer: `src/components/ApiResponseDrawer.tsx`
- PDF Report Engine: `src/lib/pdfReportGenerator.ts`

### 🎨 Rendering Specifications
- **Syntax Tokens**: Keys in cyan, strings in emerald, numbers in orange, booleans in purple, variables in amber, structural braces in slate.
- **Tree Folding**: Collapsible `▼` (expanded) and `▶` (collapsed) controls for nested `{ ... }` and `[ ... ]` blocks by default.
- **Additive Media Preview**: Detects HTML (`text/html`, rendered inside a sandboxed `<iframe sandbox="" />`), Images & SVG (`image/*` captured cleanly via `ArrayBuffer` base64 Data URLs in `runnerEngine.ts`), PDF (`application/pdf`), Audio (`audio/*`), and Video (`video/*`), adding a `Preview` / `Raw` toggle without altering standard JSON/text rendering.
- **Dark Mode**: High contrast, 0 visible borders, rounded corners (`rounded-xl`).

---

## 8. Workflow Editor & Interactive Workspace UI Architecture

### 📌 Role & Responsibility
Modular, decoupled Postman/Bruno-grade workspace ergonomics for configuring sequential API requests, testing endpoints, and inspecting live responses.

### 📂 File Locations & Modular Boundaries
- **Split-Pane Drag Resizer**: `src/components/SplitPaneResizer.tsx`
  - Encapsulates `requestAnimationFrame` delta throttling, touch & mouse drag listeners, cursor locking (`cursor: row-resize`), and container-bounded clamping (`minHeight=100`, `maxHeight=totalHeight-180`).
- **Step Request Tabs Suite**: `src/features/workflow-editor/components/tabs/`
  - `StepRequestTabs.tsx`: Unified tab orchestration with brand accent borders (`#FF6C37`), active tab state, and live badge counters (`queryCount`, `headerCount`, `varCount`, `hasBody`).
  - `ParamsTab.tsx`: Real-time query parameter grid with non-clobbering local row state, `+ Add Param`, `Clear All`, and bidirectional URL query string binding.
  - `HeadersTab.tsx`: Header table with quick preset buttons (`+ Bearer Token`, `+ Content-Type: JSON`, `+ Accept: JSON`), individual enable/disable checkboxes, and garbage-free state emission.
  - `CookiesTab.tsx`: Automatic cookie carryover controls (`carryCookies` / `useCookies`), response capture toggle (`captureCookies`), and interactive predecessor cookie banner (`hasPreviousCookieCapture`).
  - `BodyPayloadTab.tsx`: Code editor with one-click `Prettify JSON` / beautify validator and `Insert Example JSON` template helper.
  - `VariablesTab.tsx`: Visual rule builder for extracting JSON response properties via JSONPath into workflow runtime variables (`{{varName}}` ← `jsonPath`).

### ⌨️ Command Palette & Keyboard Shortcuts
- **Component**: `src/components/CommandPalette.tsx`, mounted once in `src/app/layout.tsx`; opened via `⌘K` / `Ctrl+K`, the Navbar "Search or run…" trigger, or the `putman:open-command-palette` window event.
- **Commands**: workflow actions (save, run, test step, auth helpers, base URL override, endpoint scanner, export JSON, scale test, report), navigation, open any local workflow (`getLocalWorkflows`), and theme switching. Fuzzy subsequence filtering; full keyboard navigation with ARIA combobox/listbox roles.
- **Shortcuts** (bound in the capture phase so editor smart-Enter/brace handlers never also consume them):
  | Shortcut | Action | Mechanism |
  | :--- | :--- | :--- |
  | `⌘K` / `Ctrl+K` | Toggle palette | — |
  | `⌘S` / `Ctrl+S` | Save workflow | `headerState.onSave` (same as Navbar Save) |
  | `⌘↵` / `Ctrl+↵` | Test current step | `putman:test-current-step` event → editor `handleTestSingleStep` |
  | `⌘⇧↵` / `Ctrl+Shift+↵` | Run whole workflow | `headerState.onRunWorkflow` (Preflight modal) |
- **New workflow deep link**: `/workflows?new=1` (or the `putman:new-workflow` event) opens the create form on the Workflows page.
- **Desktop-only command**: when `window.putmanDesktop.checkForUpdates` exists, a *Desktop* group shows *Check for updates* / *Update available: vX* (via `getUpdateStatus()`), opening `/version/<installed-version>`.

### 🏷️ Desktop Version Pages (`/version`, `/version/[version]`, `/api/version`)
- **Source of truth**: `src/lib/releaseInfo.ts` (`LATEST_DESKTOP_VERSION`, release date, installer asset names, semver helpers). Bump it on every desktop release.
- **`/version/[version]`** (`src/app/version/[version]/page.tsx`, dynamic, `noindex`): compares the URL version with the latest → *Update available* (old → new, accent download buttons), *Up to date*, *Pre-release*, or *Unrecognized*. Rendered by `src/components/DesktopVersionView.tsx`.
- **`/version`**: static latest-release download page.
- **Entry points** (all hidden inside the desktop app via `window.putmanDesktop`): landing page header *Desktop* link + footer *Desktop* link (`src/app/page.tsx`), and the scale-test notice's *Download Desktop App* button (`src/app/workflows/[id]/scale-test/page.tsx`, opens `/version` in a new tab so a running test isn't lost).
- **`GET /api/version`**: JSON `{ latest, releasedAt, versionPage, releasesUrl, downloads[] }`, cached 5 min, CORS `*`; polled by Putman Desktop at most once a day. See `docs/WEBSITE_TO_DESKTOP_MERGING_GUIDE.md` §5.

### 🏠 Landing Page (`/`) & SEO
- **Landing** (`src/app/page.tsx`, client component): minimal dev-focused layout: mono eyebrow (`open source · MIT · no account`), hero *"API flows, chained."*, primary CTA (*Start building* / *Continue · N workflows* for returning users via `PUTMAN_STARTED_KEY` + `getLocalWorkflows()`), GitHub link, a static 3-step chain preview (`POST /signup` → `POST /login → {{token}}` → `GET /me 200 ✓`), six one-line feature items, and a footer (GitHub · Edge runner · Desktop). *Desktop* links stay hidden inside the desktop app (`window.putmanDesktop`). Keeps the `WebApplication` JSON-LD (with `isAccessibleForFree`, MIT `license`, GitHub `sameAs`).
- **Fonts** (`src/app/fonts.ts`): Geist + Geist Mono via `next/font/google` (self-hosted at build time, no runtime Google requests; the build needs network access). Exposed as `--font-geist-sans` / `--font-geist-mono` and applied **only on the landing page**; the workspace keeps `--app-font-sans`.
- **Root metadata** (`src/app/layout.tsx`): title *"Putman: Open-Source, Local-First API Workflow Runner"*, shared description, home canonical `/`, OpenGraph/Twitter `summary_large_image` using `public/og-image.png` (1200×630, dark brand banner, *"API flows, chained."*).
- **Per-route metadata**: `/workflows` (`src/app/workflows/layout.tsx`, title + canonical `/workflows`), `/version` (own title + canonical), and `noindex, nofollow` on `/storage`, `/profile` (route `layout.tsx` files) and `/i/[id]` (encrypted tiny-import links).
- **`sitemap.ts`**: `/`, `/version`, `/workflows` only, with a fixed `SITE_LAST_UPDATED` date (bump it when public pages change).
- **`robots.ts`**: a single `*` group (named per-bot groups would make those bots ignore the `*` disallows) disallowing `/api/`, `/i/`, `/workflows/` (per-workflow views), `/storage`, `/profile`, plus the sitemap URL.

### 🛰️ Execution Route Badge (Local / Edge / Desktop)
- `src/lib/routeTelemetry.ts` passively listens to the existing `putman:route-dispatched` events from `runnerClient.ts` (no routing changes). The last event per `METHOD URL` is the route that actually produced the response, so edge → browser fallbacks are reported correctly.
- `src/components/ExecutionRouteBadge.tsx` renders next to the status pill in `ApiResponseDrawer.tsx`: **Local** (`direct`, browser execution), **Edge** (`backend`, Putman Edge Runner), **Desktop** (`engine`, Rust core).
- The status pill shows the raw status code (e.g. `404`) instead of the previous `"<code> OK"` label.

### 🎨 Design System: Sleek, Minimal & Borderless (all 7 themes)
- **Single source**: the "SLEEK MINIMAL LAYER" at the end of `src/app/globals.css` (must stay last) plus palette tokens in `src/core/theme/themes.ts`.
- **Borderless everywhere**: every theme (including Orion N5 and Clean Light) renders structural borders as transparent; separation comes from surface layering (`canvas` → `surface` → `surfaceHover` → `surfaceActive`) and soft shadows on floating layers (`.shadow-2xl`). The only visible lines are **accent state indicators**: active tab underline (`border-b-2`), active step bar (`border-l-2`), and selected cards (`border-[#FF6C37]`). Dashed dropzones keep a faint dashed outline as an affordance.
- **Typography**: UI chrome (tabs, labels, step names, menus) uses `--app-font-sans`, even where components say `font-mono`. Monospace (`--app-font-mono`) is reserved for code & data: JSON editor/viewer (`.json-code-editor`, `.request-body-container`, `.font-mono[class*=whitespace-pre]`), URL bar inputs, base URL input, `pre/code/kbd`. Both stacks use local/system fonts only (zero font downloads). `font-bold` renders at 600 for a calmer weight.
- **One accent per theme**: the primary "Test Step Now" CTA uses `--color-accent` (Orion N5 keeps its mint CTA); "Scale Test" is a neutral secondary pill.
- **Default theme is token-driven**: `<html data-theme="putman-dark" data-theme-type="dark">` is rendered server-side and the hard-coded-class → token mapping (`[data-theme] { ... }`) applies to every theme including Putman Dark.
- **Palette**: softer contrast (Putman Dark text `#ececef` on `#0b0b0d`/`#131316`), neutral `textSecondary` in all dark themes (no purple/pink/yellow body text), Clean Light uses filled inputs (`#f2f3f6`) so fields stay visible without borders.
- **Clean Light legibility**: syntax colors keep their hues (keys cyan, strings emerald, numbers orange, booleans purple, variables amber) in darker shades; the JSON editor textarea stays transparent so the colored overlay shows; editor code color falls back to the theme's primary text when the user hasn't customized it; translucent accent pills keep accent-colored text.
- **Zero-flash themes**: an inline bootstrap script in `layout.tsx` applies the saved theme's `data-theme`, `data-theme-type` and CSS variables before first paint (variable names mirror `themeContext.tsx` — keep both in sync when adding tokens).
- **Utilities**: `.kbd` keycaps; `.hairline-*` helpers resolve to transparent under the borderless design.

### ⚡ Animation & Bundle Performance
- **LazyMotion**: The root layout wraps the app in `src/components/MotionProvider.tsx` (`<LazyMotion strict>`); animation features (`domAnimation`) are fetched asynchronously from `src/lib/motionFeatures.ts` after first paint.
- **Rule**: Always use the lightweight `m` component (`import { m, AnimatePresence } from 'framer-motion'`) — never `motion.*`. `strict` mode throws in development if a full `motion` component is introduced. Do not use `layout`/`drag` props without switching the feature bundle to `domMax`.
- **Measured impact** (gzipped first-load JS, production build): ~248 KB → ~165 KB per route.
- **Hydration rule**: Never read `localStorage` during render; gate localStorage-derived render data behind a post-mount flag (see `isMounted` in `src/app/storage/page.tsx`).

---

## 9. Service Independence & Interface Matrix

| Service | Primary Module | Depends On | Zero-CORS Support | Pure Unit Testable? |
| :--- | :--- | :--- | :--- | :--- |
| **AutoSave** | `src/lib/workflowLocalStorage.ts` | LocalStorage | N/A | ✅ Yes |
| **Execute Step** | `src/core/engine/runnerEngine.ts` | `fetch`, Session Jar | ✅ Yes (Browser / Rust) | ✅ Yes |
| **Run Flow** | `src/core/engine/runnerEngine.ts` | Execute Step, Storage | ✅ Yes | ✅ Yes |
| **Scale Test** | `src/lib/scaleWorker.ts` | Web Worker / Rust Core | ✅ Yes | ✅ Yes |
| **Session & Cookies** | `src/lib/workflowLocalStorage.ts` | LocalStorage | N/A | ✅ Yes |
| **Code Parser** | `src/lib/codeParser.ts` | Static Code Strings | N/A | ✅ Yes |
| **Telemetry & PDF**| `src/components/JsonColorViewer.tsx`| Telemetry Objects | N/A | ✅ Yes |
