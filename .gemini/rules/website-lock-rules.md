# 🔒 WEBSITE STRICT LOCKDOWN & DOCUMENTATION PROTOCOL

> **THE ENTIRE WEBSITE CODEBASE (`WakeUpRunner`) IS 100% LOCKED.**  
> **NO AGENT IS ALLOWED TO MODIFY, CREATE, DELETE, OR REFACTOR ANY CODE, COMPONENT, STYLE, OR EVEN A SINGLE UI/HTML ELEMENT WITHOUT EXPLICIT PRIOR USER PERMISSION.**

## Rules:
1. **Diagnosis First**: Inspect and diagnose issues in read-only mode.
2. **Review Documentation First**: Review the corresponding documentation file in `docs/` (see `AGENTS.md` index) before formulating any proposal.
3. **Propose the Exact Diff**: Clearly explain the root cause and provide the exact proposed code changes to the user.
4. **Obtain Explicit Approval**: Ask for and wait for user approval before modifying any file or element.
5. **Update Documentation**: After every approved change, immediately update the relevant documentation so it remains synchronized with the codebase.
6. **Decoupled Architecture**: Keep `WakeUpRunner` (Port 3000) completely separate and unlinked from `PutmanDesktop` (Port 3334).
