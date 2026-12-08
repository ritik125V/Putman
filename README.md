# Putman

**Open-source, local-first multi-step API workflow and journey runner.**  
A fast, privacy-focused alternative to Postman — zero accounts, zero cloud lock-in, zero telemetry, with direct localhost loopback, a stateless Cloudflare Edge Runner for public APIs, and an optional native Rust Desktop engine.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live App](https://img.shields.io/badge/Live-putman.r8r.in-10b981)](https://putman.r8r.in)
[![Edge Runner](https://img.shields.io/badge/Edge_Runner-putman--edge--runner-f38020)](https://github.com/ritik125V/putman-edge-runner)
[![Next.js](https://img.shields.io/badge/Next.js-16.3.4-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2.8-61dafb?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript)](https://www.typescriptlang.org/)

---

## Table of Contents

- [Why Putman?](#why-putman)
- [Putman vs. Traditional Tools](#putman-vs-traditional-tools)
- [Key Features](#key-features)
- [Execution Architecture](#execution-architecture)
- [Quickstart](#quickstart)
- [Production Deployment](#production-deployment)
- [Putman Desktop](#putman-desktop)
- [Project Layout](#project-layout)
- [Verification & Tests](#verification--tests)
- [Security & Privacy](#security--privacy)
- [Contributing & License](#contributing--license)

---

## Why Putman?

Most API clients require cloud accounts, force workspace sync onto vendor servers, and gate multi-step chaining or load testing behind paid plans. Putman takes a different approach:

1. **Zero Login, Zero Tracking**: Open the app and start building immediately — no signup, no team gates, and no analytics telemetry.
2. **Local-First Sovereignty**: Workflows, headers, cookies, tokens, and run histories live strictly in your browser (`localStorage`) or local standalone runtime.
3. **End-to-End API Journeys**: Built from the ground up for dependent multi-step flows (`Signup` → `Login` → `Extract Token & Cookies` → `Authenticated Requests` → `Assertions & Report`).

---

## Putman vs. Traditional Tools

| Capability | Putman | Postman | Insomnia | Hoppscotch |
| :--- | :---: | :---: | :---: | :---: |
| **Account Required** | Never | Required | Prompted | Optional / Cloud |
| **Default Storage** | 100% Local (`localStorage`) | Cloud Synced | Cloud Default | Cloud / Local |
| **Multi-Step Chaining** | Native pipeline & extraction | Manual scripts | Manual scripts / plugins | Basic chaining |
| **Cookie Carryover** | Automatic sequential jar | Basic | Basic | Limited |
| **Localhost Calls** | Direct loopback (no agent) | Requires desktop agent | Native | Browser CORS limits |
| **Public 0-CORS Relay** | Open-source Cloudflare Worker | Proprietary cloud | Proprietary cloud | Proxy |
| **Load Testing** | Web Workers + Rust Tokio desktop | Paid add-on | Third-party | None |
| **License** | MIT | Proprietary | Freemium | MIT |

---

## Key Features

### 1. Multi-Step Workflow Orchestration
- Drag-and-drop request pipelines with cloning, disabling/skipping, per-step execution, and full-journey runs.
- Global workflow Base URLs with automatic path resolution and per-step overrides.
- Full request/response inspection with status assertions and round-trip latency timings.

### 2. Variable Templating & JSONPath Extraction
- Interpolate `{{variable}}` placeholders across URLs, query parameters, headers, and request bodies.
- Extract nested response values via dot notation and array indexing (e.g., `data.token`, `$.items[0].id`) for immediate use in downstream steps.

### 3. Stateful Cookie Jar
- Captures multi-value `Set-Cookie` headers across sequential steps cleanly.
- Deduplicates and forwards cookies automatically into subsequent requests without boilerplate scripts.

### 4. Rich Response & Media Inspector
- Syntax-colored JSON viewer with collapsible object/array trees (`▼` / `▶`) and customizable editor text colors.
- Automatic inline rendering for **HTML** (sandboxed preview frame), **SVG** and binary images (`PNG`, `JPEG`, `WebP`, `GIF`, `AVIF`), **PDF**, **Audio**, and **Video** responses.

### 5. AI Agent Tiny URL Import & AST Route Discovery
- **Tiny URL Import** (`/api/import/tiny` + `/i/<id>`): Copy an environment-aware prompt (`localhost` locally or your production domain) into any AI coding assistant; it encodes workflows into Brotli-compressed, AES-256-GCM encrypted links for one-click import.
- **Endpoint Scanner**: Built-in AST parser scanning local source folders or public GitHub repositories (`Express`, `FastAPI`, `Django`, `Spring Boot`, `Next.js`).

### 6. Scale & Load Testing
- **Web App**: Non-blocking Web Worker load generator with real-time throughput, error counts, and latency percentiles.
- **Desktop App**: Multi-threaded Rust Tokio socket engine delivering raw OS-level benchmarking without browser socket caps.

### 7. Themes, Storage Controls & PDF Audit Reports
- Instant zero-flash switching across **7 themes**: `Putman Dark`, `Dracula Official`, `Panda Syntax`, `Tokyo Night Storm`, `Monokai Pro`, `Orion N5`, and `Modern Clean Light`.
- Two-tier decoupled `localStorage`: sanitized shareable blueprints (`wakeup_local_workflows_v1`) separated from carried runtime secrets/cookies (`wakeup_local_api_data_v1`), with JSON backup/restore.
- Lazy-loaded `jsPDF` executive run report generation on demand.

### 8. Keyboard-First Workflow
- **Command palette** (`⌘K` / `Ctrl+K`): jump to any workflow, run actions, open tools, or switch themes.
- `⌘S` save · `⌘↵` test current step · `⌘⇧↵` run the whole workflow (use `Ctrl` on Windows/Linux).
- Every response shows where it executed: **Local** (direct from your browser), **Edge** (stateless relay), or **Desktop** (native Rust engine).

---

## Execution Architecture

Putman routes each request dynamically based on runtime environment and target address:

```text
                    ┌──────────────────────────────────────────────┐
                    │         Putman Interface (React 19)          │
                    │  Pipeline • Request Tabs • Resizer • Drawer  │
                    └──────────────────────┬───────────────────────┘
                                           │
                        Web Browser or Putman Desktop?
                                ┌──────────┴──────────┐
                          [Web Browser]        [Putman Desktop]
                                │                     │
                 Localhost / LAN or Public?           ▼
                    ┌───────────┴───────────┐   Native Rust Core
              [Localhost / LAN]     [Public API]  (Tokio Sockets,
                    │                     │        0 Browser CORS,
                    ▼                     ▼        Arbitrary Headers)
          Direct Loopback        Open-Source Edge Relay
          (127.0.0.1, 0 hops)    (run.putman.r8r.in/api)
                    │                     │
                    └──────────┬──────────┘
                               ▼
                    ┌──────────────────────┐
                    │  Target API Service  │
                    └──────────────────────┘
```

The public Cloudflare Edge Runner is maintained in its own open-source repository:  
**[github.com/ritik125V/putman-edge-runner](https://github.com/ritik125V/putman-edge-runner)**

---

## Quickstart

### Prerequisites
- **Node.js** `20.9.0` or higher
- **npm**, **pnpm**, or **yarn**

### 1. Clone & Install
```bash
git clone https://github.com/ritik125V/Putman.git
cd Putman
npm install
```

### 2. Configure Environment *(Optional)*
```bash
cp .env.example .env.local
```

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | `https://putman.r8r.in` | Canonical origin used for metadata and AI import prompts |
| `NEXT_PUBLIC_API_RUNNER_URL` | `https://run.putman.r8r.in/api` | Edge runner endpoint (point to your own [putman-edge-runner](https://github.com/ritik125V/putman-edge-runner) deploy if self-hosting) |

### 3. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Production Deployment

[`next.config.ts`](next.config.ts) enables `output: "standalone"` for Docker and self-hosted Node.js deployments, and automatically omits it when `VERCEL` is set so Vercel uses its native packaging.

### Option A: Vercel
```bash
npm install -g vercel
vercel deploy --prod
```

### Option B: Docker
```bash
docker build -t putman:latest .

docker run -d \
  -p 3000:3000 \
  -e NEXT_PUBLIC_APP_URL="https://your-domain.com" \
  -e NEXT_PUBLIC_API_RUNNER_URL="https://run.putman.r8r.in/api" \
  --name putman-runner \
  --restart unless-stopped \
  putman:latest
```

### Option C: Node.js Standalone (VPS / PM2)
```bash
npm run build
cp -r .next/static .next/standalone/.next/
cp -r public .next/standalone/

PORT=3000 node .next/standalone/server.js
```

---

## Putman Desktop

For unrestricted OS kernel sockets, arbitrary restricted headers (`User-Agent`, `Origin`, `Referer`, `Cookie`), and native Tokio load testing without browser socket limits, use the companion Electron + Rust desktop app ([**putman-desktop**](https://github.com/ritik125V/putman-desktop), `Port 3334`).

- **End Users**: Download installers for Windows (`.exe` installer or portable) or Linux (`.AppImage` / `.deb`) from [**putman.r8r.in/version**](https://putman.r8r.in/version) or [**GitHub Releases**](https://github.com/ritik125V/putman-desktop/releases). The desktop app checks `/api/version` daily and links to `/version/<your-version>` when an update is available.
- **Developers (Local)**:

```bash
npm run desktop
```

---

## Project Layout

```text
Putman/
├── src/
│   ├── app/                                  # Next.js 16 App Router pages & API routes
│   │   ├── api/import/tiny/route.ts          # Encrypted Tiny URL workflow import endpoint
│   │   ├── i/[id]/page.tsx                   # Short-link workflow import page
│   │   ├── layout.tsx                        # Root layout & ThemeProvider
│   │   ├── page.tsx                          # Root redirect
│   │   ├── profile/page.tsx                  # Storage telemetry & editor color customization
│   │   ├── storage/page.tsx                  # Local blueprint & carried secret inspector
│   │   └── workflows/
│   │       ├── page.tsx                      # Workflow manager & creation modal
│   │       ├── import/page.tsx               # Direct workflow import page
│   │       └── [id]/
│   │           ├── page.tsx                  # Workflow editor orchestrator
│   │           ├── report/page.tsx           # Run audit report & PDF export
│   │           └── scale-test/page.tsx       # Scale testing & latency percentile view
│   ├── components/
│   │   ├── Navbar.tsx                        # Global header, route indicator & theme switcher
│   │   ├── SplitPaneResizer.tsx              # Draggable request/response split resizer
│   │   ├── WorkflowImportView.tsx            # Shared import preview & confirmation UI
│   │   └── ApiResponseDrawer.tsx             # Inspect drawer with JSON tree & media preview
│   ├── features/
│   │   └── workflow-editor/
│   │       ├── hooks/                        # useWorkflowEditor & useWorkflowRunner
│   │       └── components/tabs/              # Payload, headers, cookies, variables & AI import
│   ├── services/
│   │   └── storage/                          # Decoupled blueprint & carried data stores
│   ├── core/
│   │   ├── engine/                           # runnerEngine, runnerClient & context binding
│   │   └── theme/                            # 7 Theme definitions & semantic CSS variables
│   └── lib/
│       ├── aiAgentImport.ts                  # Environment-aware AI prompt & import helpers
│       ├── tinyWorkflowCodec.ts              # Brotli + AES-256-GCM Tiny URL codec
│       ├── workflowLocalStorage.ts           # Schema validation, CRUD & ObjectId helpers
│       └── pdfReportGenerator.ts             # Lazy-loaded jsPDF generator
├── scripts/
│   └── benchmark-architecture.js             # Automated architecture & engine benchmark
├── docs/                                     # Architecture & engine specifications
├── Dockerfile                                # Multi-stage production standalone container
├── next.config.ts                            # Production build configuration
├── LICENSE                                   # MIT License
└── package.json
```

---

## Verification & Tests

Run the automated architecture benchmark and TypeScript check:

```bash
npm test
npx tsc --noEmit
```

`npm test` (`scripts/benchmark-architecture.js`) verifies:
1. Interactive split-pane drag resizer & UI feature integrity
2. Zero legacy WebSocket or database dependencies
3. Complete semantic CSS variable coverage across all 7 themes
4. Lazy-loading of `jsPDF`
5. Variable interpolation (`{{var}}`) and nested JSONPath extraction
6. Editor ergonomics and header layout contracts

---

## Security & Privacy

- **Zero Telemetry**: Putman sends no analytics, usage beacons, or tracking cookies.
- **Browser Sandbox Isolation**: Workflows, auth headers, and session cookies remain in local browser storage.
- **Direct Loopback Execution**: `localhost`, `127.0.0.1`, `.local`, and private LAN requests execute directly from your client and are never proxied through the cloud edge runner.
- **Stateless Public Relay**: Public requests routed via [`putman-edge-runner`](https://github.com/ritik125V/putman-edge-runner) are statelessly forwarded with SSRF filtering and zero persistence.

---

## Contributing & License

Contributions, bug reports, and pull requests are welcome.  
Licensed under the **[MIT License](LICENSE)**.
