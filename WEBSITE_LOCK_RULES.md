# 🔒 WEBSITE STRICT LOCKDOWN & DOCUMENTATION PROTOCOL

> **CRITICAL DIRECTIVE — MANDATORY FOR ALL AI AGENTS & SUBAGENTS**
> 
> **THE ENTIRE WEBSITE CODEBASE (`WakeUpRunner`) IS CURRENTLY 100% LOCKED.**
> **NO AGENT IS ALLOWED TO MODIFY, CREATE, DELETE, OR REFACTOR ANY CODE, COMPONENT, STYLE, OR EVEN A SINGLE UI/HTML ELEMENT WITHOUT EXPLICIT PRIOR USER PERMISSION.**

---

## 1. Absolute Website Lockdown

Every part of the `WakeUpRunner` repository is under strict lock:
- `src/app/**` (Pages, layouts, routes, styles, views)
- `src/components/**` (UI components, headers, dialogs, drawers, viewers)
- `src/features/**` (Workflow editor, hooks, modules)
- `src/core/**` (Execution engine, client runner, type schemas)
- `src/lib/**` (Storage, API connectors, utilities, helpers)
- `public/**` (Static assets, logos, icons, configurations)
- Root configuration files (`package.json`, `tsconfig.json`, `next.config.ts`, etc.)

---

## 2. Mandatory Protocol for Any Modification

If any task, bug fix, feature, or refactoring requires modifying the website:

1. **Strictly Read-Only First**: Inspect, diagnose, and read files only. DO NOT write or edit any file.
2. **Review Architecture Documentation First**: For any feature or instruction, check the corresponding documentation file in the Master Documentation Index before formulating changes.
3. **Explain the Root Cause**: Present a clear, thorough explanation of what is causing the issue.
4. **Present the Exact Proposed Diff / Changes**: Show the user the exact files and lines of code you propose to modify.
5. **Obtain Explicit User Approval**: You MUST ask the user for permission and wait for their explicit approval before modifying even a single character or HTML element.
6. **Update Documentation Immediately**: After changes are made, update the relevant documentation files so they always stay in sync with the codebase.
7. **No Stealth Modifications**: Never batch a website change together with another task or make "drive-by" refactorings.

---

## 3. Master Documentation Index & Feature Map

Agents MUST consult the specific documentation file that links to the requested feature:

| Feature / Domain | Documentation File | Description / Scope |
| :--- | :--- | :--- |
| **AutoSave & Persistence** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 1)* | Decoupled blueprints (`wakeup_local_workflows_v1`), carried data store (`wakeup_local_api_data_v1`), autosave debouncing. |
| **Execute Step & Routing** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 2)* & [`docs/API_ENGINE_ARCHITECTURE_AND_SECURITY.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/API_ENGINE_ARCHITECTURE_AND_SECURITY.md) | Browser loopback for localhost (0 CORS), Cloudflare Edge Runner for public APIs, Rust engine on desktop. |
| **Run Flow & Multi-Step** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 3)* | Step execution sequencing, assertions, and run summaries. |
| **Scale & Load Testing** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 4)* | Web Workers (`scaleWorker.ts`), Rust bridge (`tauriBridge.ts`), Grafana telemetry graphs, baseline tagging. |
| **Cookies & Variables** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 5)* & [`docs/API_ENGINE_ARCHITECTURE_AND_SECURITY.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/API_ENGINE_ARCHITECTURE_AND_SECURITY.md) | `Set-Cookie` carryover across steps, JSONPath extraction, variable interpolation `{{var}}`. |
| **Code Parser / Discovery** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 6)* | AST endpoint scanning (Express, FastAPI, Django, Spring, Next.js). |
| **Telemetry, Viewer & PDF** | [`docs/CORE_SERVICES_ARCHITECTURE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/CORE_SERVICES_ARCHITECTURE.md) *(Service 7)* & [`AGENT_INSTRUCTIONS.md`](file:///home/ritikk/Projects/WakeUpRunner/AGENT_INSTRUCTIONS.md) | JSON syntax token colorizer, tree folding (`▼`/`▶`), dark mode tokens (no borders), PDF generator. |
| **Website Lock & Guardrails** | [`WEBSITE_LOCK_RULES.md`](file:///home/ritikk/Projects/WakeUpRunner/WEBSITE_LOCK_RULES.md) & [`AGENT_INSTRUCTIONS.md`](file:///home/ritikk/Projects/WakeUpRunner/AGENT_INSTRUCTIONS.md) | 100% website lock rules, explicit user approval requirement, desktop decoupling. |

---

## 4. Decoupling Guarantee: Website & Desktop Application

- The **Website (`WakeUpRunner`)** runs on port `3000`.
- The **Desktop Application (`PutmanDesktop`)** runs independently on port `3334` using its own isolated standalone runtime and native Rust engine.
- The two applications are **completely decoupled and independent**.
- Changes made to the desktop application must **NEVER** affect or touch the website.
- Changes made to the website must **NEVER** break or depend on desktop internals.

---

> **Summary Checklist for Agents:**
> - [ ] Did I review the relevant documentation from the Master Index first?
> - [ ] Did I propose the change to the user first?
> - [ ] Did the user give explicit permission to edit this specific file/element?
> - [ ] Did I update the relevant documentation after applying the change?
> - [ ] Am I keeping the website decoupled from the desktop app?
> - [ ] If NO to any of the above: **DO NOT TOUCH THE FILE.**
