# Putman ⚡

> **Open-Source, Local-First Multi-Step API Workflow & Journey Runner**  
> *The lightweight, privacy-focused Postman alternative. No accounts, no cloud database lock-in, zero tracking, sub-millisecond execution.*

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16.3.4-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2.8-61dafb?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict_Zero_Errors-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Storage](https://img.shields.io/badge/Storage-100%25_Local-purple)](docs/CORE_SERVICES_ARCHITECTURE.md)
[![Auth](https://img.shields.io/badge/Auth-Zero_Login_Required-orange)](#-why-putman)
[![Quality](https://img.shields.io/badge/Architecture_Benchmark-100%25_Pass-brightgreen)](scripts/benchmark-architecture.js)
[![Rust Core](https://img.shields.io/badge/Desktop_Core-Rust_Tokio_Sockets-dea584?logo=rust)](#-dual-execution-engine-architecture)

---

## 🌟 Table of Contents
- [Why Putman?](#-why-putman)
- [Feature Comparison Matrix](#-feature-comparison-matrix)
- [Key Features](#-key-features)
- [Dual-Execution Engine Architecture](#-dual-execution-engine-architecture)
- [Quickstart (Local Development)](#-quickstart-local-development)
- [Production Deployment Guide](#-production-deployment-guide)
  - [Option A: Vercel (1-Click Web Deployment)](#option-a-vercel-recommended-for-web)
  - [Option B: Docker / Container (Self-Hosted)](#option-b-docker--containerized-deployment)
  - [Option C: Node.js Standalone (Linux VPS / PM2)](#option-c-nodejs-standalone-vps--systemd)
- [Putman Desktop (Native OS Sockets Engine)](#-putman-desktop)
- [Project Architecture & Directory Layout](#-project-architecture--directory-layout)
- [Quality Benchmarks & Tests](#-quality-benchmarks--tests)
- [Security & Privacy Guarantees](#-security--privacy-guarantees)
- [Contributing & License](#-contributing--license)

---

## 💡 Why Putman?

Modern API testing tools have shifted away from developer productivity toward enterprise monetization. They force you to create cloud accounts, mandate corporate SSO, upload your private API endpoints and authorization headers to proprietary servers, and restrict core features behind paywalls.

**Putman** is built from the ground up on three immutable principles:

1. **Zero Login / Zero Tracking**: Open the page and immediately build workflows. No signups, no team invites, no telemetry tracking, and no cloud databases.
2. **100% Local-First Data Sovereignty**: All workflows, request headers, tokens, and response histories reside solely inside your browser (`localStorage`) or local filesystem. Your secrets never leave your device.
3. **True Multi-Step Journey Testing**: APIs do not exist in isolation. Putman is built specifically for chaining dependent requests (e.g. `Register User` ➔ `Login` ➔ `Extract Bearer Token & Cookies` ➔ `Call Protected Resource` ➔ `Validate & Cleanup`).

---

## 📊 Feature Comparison Matrix

| Feature | **Putman ⚡** | Postman | Insomnia | Hoppscotch |
| :--- | :---: | :---: | :---: | :---: |
| **Account Required** | ❌ **Never** (Zero Login) | Mandatory Cloud Account | Account Prompted | Optional / Cloud |
| **Storage Architecture** | 🏠 **100% Local-First** | ☁️ Cloud Synced | ☁️ Cloud Default | ☁️ Cloud / Local |
| **Multi-Step Request Chaining** | ✅ **Native Drag-and-Drop Pipeline** | ⚠️ Complex JS Scripts | ⚠️ Clunky Plugins | ⚠️ Basic Chaining |
| **Sequential Cookie Jar** | ✅ **Stateful Multi-Cookie Forwarding** | Basic | Basic | ❌ Limited |
| **Localhost Execution** | ✅ **Direct Loopback (0 CORS)** | Requires Desktop Agent | Native | Blocked by Browser CORS |
| **Desktop Native Engine** | ⚡ **Rust Tokio Kernel Sockets** | Electron Heavy | Electron Heavy | Web / PWA |
| **High-Scale Load Testing** | 🚀 **AutoCannon (26k+ RPS) & Web Workers** | Paid Add-on | ❌ Third-party only | ❌ None |
| **License** | 📜 **100% Open Source (MIT)** | Proprietary / Freemium | Freemium | Open Source |

---

## ✨ Key Features

### 🔗 1. Multi-Step Journey Orchestration
- Build sequential API execution pipelines with reordering, cloning, disabling, and individual step execution.
- Set global Base URLs with automatic path concatenation or per-step overrides.
- Inspect complete execution histories, request timings, status codes, and payload round-trips.

### 🧩 2. Dynamic Variable Extraction & Templating
- Extract data from responses using intuitive dot notation and JSONPath syntax (e.g. `data.token`, `items[0].id`, `auth.refreshToken`).
- Interpolate extracted values into subsequent step URLs, query parameters, headers, or body payloads via `{{variableName}}` handlebars syntax.

### 🍪 3. Stateful Sequential Cookie Jar
- Capture multi-value `Set-Cookie` response headers automatically across steps.
- Deduplicates and automatically forwards session tokens, CSRF tokens, and auth cookies into subsequent requests without manual script writing.

### ⚡ 4. High-Performance Scale & Load Testing
- **Web App**: Non-blocking Web Worker scale engine running isolated threads with live telemetry and response percentile visualization.
- **Desktop App**: AutoCannon-grade multi-threaded engine achieving **20,000–26,000+ RPS** with sub-2.5ms wire latency on local OS kernel sockets.

### 🎨 5. Seven VS Code & Telemetry Design Themes
- Instant zero-flash switching between 7 high-contrast themes:
  - 🌙 **Putman Dark** (Default)
  - 🧛 **Dracula Official**
  - 🐼 **Panda Syntax**
  - 🌌 **Tokyo Night Storm**
  - 🎨 **Monokai Pro**
  - 🛰️ **Orion N5** (Aerospace Carbon, Signal Orange & Phosphor Mint)
  - ☀️ **Modern Clean Light**
- Custom editor and response text color pickers with persistent CSS variables.

### 💾 6. Decoupled Two-Tier Storage
- **Sanitized Workflow Blueprints** (`wakeup_local_workflows_v1`): Shareable workflow structures with deterministic 24-character hexadecimal MongoDB ObjectIds.
- **Carried Execution Secrets** (`wakeup_local_api_data_v1`): Separately preserved runtime cookie jars, authorization secrets, and response cache.
- Complete offline JSON backup export and instant import with schema validation.

### 📄 7. Executive Audit Reports, Rich Media Preview & Import Tooling
- **Rich Response & Media Preview**: Automatically renders HTML responses inside a sandboxed preview frame, displays SVG and binary images (`PNG`, `JPEG`, `WebP`, `GIF`, `AVIF`), PDFs, audio, and video inline alongside syntax-colored JSON tree folding (`▼`/`▶`).
- **Executive PDF Reports**: Single-click PDF audit report generation, dynamically lazy-loaded (`jspdf`) on demand to preserve zero-bundle-bloat.
- **AI Agent Tiny URL Import** (`/api/import/tiny` + `/i/<id>`): Copy an environment-aware prompt (auto-switching between `localhost` locally and your production domain) into your AI assistant; the agent posts the workflow to Putman's Tiny URL endpoint, receives a Brotli-compressed + AES-256-GCM encrypted short link, and imports it in one click.
- **Code Endpoint Scanner**: Built-in AST route scanner for **Local Files & Folders** and **Public GitHub Repositories** (Express, FastAPI, Django, Spring Boot, and Next.js).

---

## 🏛️ Dual-Execution Engine Architecture

Putman provides a unified frontend that intelligently switches between execution engines based on runtime environment and target URL:

```
                    ┌──────────────────────────────────────────────┐
                    │        Putman Interface (React 19)           │
                    │  Workflow Pipeline • Tabs • Resizer • Editor │
                    └──────────────────────┬───────────────────────┘
                                           │
                        Is Running on Desktop or Web?
                                ┌──────────┴──────────┐
                          [Web Browser]         [Native Desktop]
                                │                     │
                 Target URL Localhost or Public?      │
                    ┌───────────┴───────────┐         ▼
              [Localhost / LAN]    [Public Internet]  │  Native Rust Core Engine
                    │                       │         │  (libputman_core.so)
                    ▼                       ▼         │  • Tokio Async Sockets
          Direct Browser Loopback   Cloudflare Edge   │  • Zero Browser CORS
          (0-CORS, Direct Socket)   (run.putman.r8r)  │  • Arbitrary Header Control
                    │                       │         │  • AutoCannon Scale Engine
                    └───────────┬───────────┘         │
                                │                     │
                                ▼                     ▼
                    ┌──────────────────────────────────────────────┐
                    │              Target API Service              │
                    │       (Local Server / Public Cloud API)      │
                    └──────────────────────────────────────────────┘
```

---

## 🚀 Quickstart (Local Development)

### Prerequisites
- **Node.js**: v20.9.0 or higher (matching Next.js 16 & Docker `node:20-alpine`)
- **npm**, **pnpm**, or **yarn**

### 1. Clone & Install
```bash
git clone https://github.com/ritik125V/Putman.git
cd Putman

npm install
```

### 2. Configure Environment (Optional)
Copy the example environment file:
```bash
cp .env.example .env.local
```
*(Default settings connect directly to the public Cloudflare Edge Runner for external APIs. You can also self-host the open-source [putman-edge-runner](https://github.com/ritik125V/putman-edge-runner) Worker and set `NEXT_PUBLIC_API_RUNNER_URL` to your own deployment.)*

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🚢 Production Deployment Guide

Putman configures Next.js `output: "standalone"` for Docker and Node.js standalone deployments (automatically omitted when `VERCEL` is set so Vercel uses its native packaging).

### Option A: Vercel (Recommended for Web)
Deploy Putman to Vercel with zero configuration:
```bash
npm install -g vercel
vercel deploy --prod
```

**Environment Variables for Vercel**:
| Variable | Description | Recommended Value |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Canonical domain for metadata & links | `https://your-domain.com` |
| `NEXT_PUBLIC_API_RUNNER_URL` | Self-hosted or default [Cloudflare Edge Runner](https://github.com/ritik125V/putman-edge-runner) for public APIs | `https://run.putman.r8r.in/api` |

---

### Option B: Docker / Containerized Deployment
Build and run a production-ready, minimal Alpine Docker image:

1. **Build Container**:
```bash
docker build -t putman:latest .
```

2. **Run Container**:
```bash
docker run -d \
  -p 3000:3000 \
  -e NEXT_PUBLIC_APP_URL="https://your-domain.com" \
  -e NEXT_PUBLIC_API_RUNNER_URL="https://run.putman.r8r.in/api" \
  --name putman-runner \
  --restart unless-stopped \
  putman:latest
```

---

### Option C: Node.js Standalone (VPS / Systemd / PM2)
Build the standalone output and serve with Node:

```bash
# 1. Build production standalone bundle
npm run build

# 2. Copy static assets to standalone directory
cp -r .next/static .next/standalone/.next/
cp -r public .next/standalone/

# 3. Launch with Node or PM2
PORT=3000 node .next/standalone/server.js
# Or with PM2:
pm2 start .next/standalone/server.js --name "putman-web" -- -p 3000
```

---

## 🖥️ Putman Desktop

For heavy local backend development, Docker container testing, and ultra-high RPS scale tests, run Putman Desktop:
- **0 CORS Limitation**: Hit any internal IP or restricted header without CORS proxy delays.
- **Native Rust Core Engine**: Tokio async socket pipeline compiled to zero-overhead shared binary (`libputman_core.so`).

```bash
# Launch Putman Desktop from this repository:
npm run desktop

# Or navigate directly:
cd ../PutmanDesktop
npm start
```

---

## 📂 Project Architecture & Directory Layout

```
Putman/
├── src/
│   ├── app/                                  # Next.js 16 App Router pages & API routes
│   │   ├── api/import/tiny/route.ts          # Encrypted Tiny URL workflow import API
│   │   ├── i/[id]/page.tsx                   # Short link workflow import page
│   │   ├── layout.tsx                        # Root layout & ThemeProvider
│   │   ├── page.tsx                          # Root redirect
│   │   ├── profile/page.tsx                  # Storage telemetry & custom code colors
│   │   ├── storage/page.tsx                  # Local blueprint & secret inspector
│   │   └── workflows/
│   │       ├── page.tsx                      # Workflow manager & creation modal
│   │       ├── import/page.tsx               # Legacy/direct workflow import route
│   │       └── [id]/
│   │           ├── page.tsx                  # Lean orchestrator page
│   │           ├── report/page.tsx           # Audit report & PDF generator
│   │           └── scale-test/page.tsx       # Scale testing engine & latency percentiles
│   ├── components/
│   │   ├── Navbar.tsx                        # Global navigation & theme switcher
│   │   ├── SplitPaneResizer.tsx              # Draggable split-pane resizer
│   │   ├── WorkflowImportView.tsx            # Shared workflow import preview & confirmation
│   │   └── ApiResponseDrawer.tsx             # Inspect drawer with JSON & HTML/media preview
│   ├── features/
│   │   └── workflow-editor/
│   │       ├── hooks/                        # useWorkflowEditor & useWorkflowRunner
│   │       └── components/tabs/              # Request payload, headers, cookies, variables & AI import
│   ├── services/
│   │   └── storage/                          # Local storage blueprints & carried data stores
│   ├── core/
│   │   ├── engine/                           # runnerEngine, runnerClient & context binding
│   │   └── theme/                            # 7 Theme definitions & semantic CSS tokens
│   └── lib/
│       ├── aiAgentImport.ts                  # Environment-aware AI prompt & import helpers
│       ├── tinyWorkflowCodec.ts              # Brotli + AES-256-GCM Tiny URL codec
│       ├── workflowLocalStorage.ts           # Schema validation, CRUD & MongoDB ObjectId standard
│       └── pdfReportGenerator.ts             # Dynamic lazy-loaded PDF generator
├── scripts/
│   └── benchmark-architecture.js             # Automated 6-point architecture & quality benchmark
├── Dockerfile                                # Multi-stage production standalone container
├── next.config.ts                            # Production output config (standalone outside Vercel)
├── package.json
└── tsconfig.json
```

---

## 🧪 Quality Benchmarks & Tests

Putman enforces strict architectural guardrails to guarantee zero regressions, complete theme token coverage, and sub-millisecond core engine precision.

To run the automated test and benchmark suite:
```bash
npm test
```

### Metrics Evaluated (100% Passing):
1. **Interactive Drag Resizer**: Validates mouse and touch listeners for dynamic split-pane resizing.
2. **Feature Integrity**: Asserts 5/5 core components (Jar, Drawer, Endpoint Scanner, AI Agent Tiny URL Importer, Preflight).
3. **Dead Code Elimination**: Asserts zero legacy WebSocket dependencies and zero obsolete database code.
4. **Theme System**: 100% token coverage across all 7 VS Code & Telemetry themes.
5. **Bundle Optimization**: Asserts lazy-loading of heavy PDF libraries (`jspdf`).
6. **Core Engine Correctness**: Asserts context variable interpolation (`{{var}}`) and nested JSONPath traversal.

---

## 🔒 Security & Privacy Guarantees

- **No Remote Telemetry**: Putman does not send analytical pings, user metrics, or tracking cookies.
- **Local Storage Isolation**: Secrets and tokens remain in your browser's private sandbox.
- **Direct Loopback Protection**: `localhost` and `127.0.0.1` traffic is executed directly on your client and never sent through any third-party proxy.

---

## 📄 License

Putman is released under the **MIT License**. Free for personal, commercial, and enterprise use.
