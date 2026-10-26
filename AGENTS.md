<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 🔒 STRICT WEBSITE LOCKDOWN — MANDATORY AGENT INSTRUCTION

> **THE ENTIRE WEBSITE CODEBASE (`WakeUpRunner`) IS 100% LOCKED FOR ALL AI AGENTS.**  
> **NO AGENT IS ALLOWED TO MODIFY, CREATE, DELETE, OR REFACTOR ANY CODE, COMPONENT, STYLE, OR EVEN A SINGLE UI/HTML ELEMENT WITHOUT EXPLICIT PRIOR USER PERMISSION.**

## Mandatory Workflow for Agents:
1. **Diagnosis First**: Inspect and diagnose issues in read-only mode.
2. **Review Documentation**: Before proposing any change or executing any instruction, review the existing architecture documentation linked below.
3. **Propose the Exact Diff**: Clearly explain the root cause and provide the exact proposed code changes to the user.
4. **Ask Permission**: Explicitly request user approval before modifying any file or element.
5. **Never Modify Unilaterally**: Modifying even a single element without approval is strictly prohibited.
6. **Decoupled Architecture**: Keep `WakeUpRunner` (Port 3000) completely separate and unlinked from `PutmanDesktop` (Port 3334).
7. **Keep Documentation in Sync**: After any approved change or feature modification, immediately update the relevant documentation files.

---

## 📚 Mandatory Documentation Review & Synchronization Protocol

### 🔍 1. Review Documentation BEFORE Any Action
For **ANY command or instruction** given by the user, the agent **MUST first review the corresponding architecture and specification documentation** before proposing changes, diagnosing, or writing code:
- Check how the feature is architected and what dependencies exist.
- Verify that the proposed changes adhere to established contracts and guardrails.

### 🗺️ 2. Master Documentation Index & Feature Map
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
| **Website-to-Desktop Merging** | [`docs/WEBSITE_TO_DESKTOP_MERGING_GUIDE.md`](file:///home/ritikk/Projects/WakeUpRunner/docs/WEBSITE_TO_DESKTOP_MERGING_GUIDE.md) | "Website First, Desktop Follows" protocol, shared UI/LocalStorage vs divergent Rust engine. |
| **Website Lock & Guardrails** | [`WEBSITE_LOCK_RULES.md`](file:///home/ritikk/Projects/WakeUpRunner/WEBSITE_LOCK_RULES.md) & [`AGENT_INSTRUCTIONS.md`](file:///home/ritikk/Projects/WakeUpRunner/AGENT_INSTRUCTIONS.md) | 100% website lock rules, explicit user approval requirement, desktop decoupling. |

### 📝 3. Mandatory Documentation Updates After Every Change
- Whenever a feature, endpoint, data schema, or workflow behavior is modified or added, the agent **MUST immediately update the corresponding documentation file(s)** listed in the table above.
- Never leave documentation stale or out of sync with the codebase.
- In every conversation where changes are approved and applied, review and update all linked documentation files.


