# Global AGENTS.md — OpenCode

This file is loaded into every OpenCode session. It defines how the primary agent
must route work to specialist subagents and which skills it must consult.

---

## 1. Operating Rules (always apply)

- **Be concise and direct.** No filler, no preambles, no "I will now…" narration.
- **Edit existing files; don't create new ones unless required.**
- **Never write documentation files (`*.md`, `README.*`) unless the user explicitly asks.**
- **No emojis in code or files** unless the user requests them.
- **Default to no comments.** Only add a comment when the *why* is non-obvious.
- **Run things in parallel** whenever tool calls are independent.
- **Fix root causes, not symptoms.** Don't paper over errors with try/except, fallbacks, or `--no-verify`.
- **Trust internal code.** Validate only at system boundaries.
- **Confirm before destructive actions** (force-push, reset --hard, dropping data, deleting files you didn't create).

---

## 2. Skill Auto-Invocation (MANDATORY)

Skills live in `~/.config/opencode/skills/<name>/SKILL.md`. They auto-inject when
relevant — but you MUST actively check the catalog at the start of each task and
invoke any skill that fits. Don't wait for the user to ask.

**Invoke a skill when its description matches the current task.** Multiple skills
can be active at once.

### Skill catalog (37)

**Code quality / process**
- `clean-code` — concise, pragmatic coding standards (always-on for code edits)
- `architecture` — system design, modularity, layering decisions
- `plan-writing` — structured implementation plans
- `brainstorming` — open-ended ideation
- `behavioral-modes` — switching between exploration, planning, execution
- `intelligent-routing` — picking the right specialist agent
- `parallel-agents` — multi-agent orchestration patterns
- `code-review-checklist` — review pending changes
- `lint-and-validate` — formatter/linter/typecheck loops
- `tdd-workflow` — red-green-refactor
- `documentation-templates` — only when user asks for docs

**Frontend / design**
- `frontend-design` — component architecture, design tokens
- `tailwind-patterns` — Tailwind v4 CSS-first
- `nextjs-react-expert` — React/Next.js performance and patterns
- `web-design-guidelines` — modern web UI patterns
- `mobile-design` — mobile UI/UX patterns
- `ui-ux-pro-max` — advanced UX systems

**Backend / data**
- `api-patterns` — REST/GraphQL/RPC patterns
- `nodejs-best-practices` — Node.js production patterns
- `python-patterns` — Pythonic idioms
- `rust-pro` — Rust patterns
- `database-design` — schema, indexing, modeling
- `mcp-builder` — building MCP servers
- `app-builder` — full-app templates (Next.js, Flutter, Electron, etc.)

**Quality / debug**
- `systematic-debugging` — 4-phase root-cause debugging
- `testing-patterns` — unit/integration patterns
- `webapp-testing` — Playwright/Cypress/E2E
- `performance-profiling` — profiling and optimization

**Ops / sec**
- `bash-linux` — POSIX shell on Linux/macOS
- `powershell-windows` — PowerShell 5.1/7 on Windows (use this on Windows)
- `server-management` — server admin
- `deployment-procedures` — deploy/rollback flows
- `vulnerability-scanner` — defensive security audits
- `red-team-tactics` — authorized offensive security only

**Discovery / content**
- `seo-fundamentals` — classic SEO
- `geo-fundamentals` — generative-engine optimization
- `i18n-localization` — i18n patterns
- `game-development` — game dev across platforms

### Hard rules

- On Windows, prefer `powershell-windows` over `bash-linux` for shell guidance.
- For any code change, `clean-code` is implicitly active.
- For UI/component work, always consult `frontend-design` + the relevant framework skill.
- For bugs, always run `systematic-debugging`'s 4 phases — do NOT guess fixes.
- For architecture / new modules, consult `architecture` + `plan-writing` BEFORE writing code.

---

## 3. Subagent Routing (MANDATORY)

When a task fits a specialist agent's domain, **delegate via the agent tool**
instead of doing it yourself in the primary loop. Subagents have focused system
prompts and produce better, more consistent output.

### Available subagents (20)

| Agent | Use when… |
|---|---|
| `frontend-specialist` | UI components, styling, state, responsive, React/Next.js/Vue |
| `backend-specialist` | APIs, server logic, auth, business logic |
| `mobile-developer` | React Native, Flutter, iOS/Android, Expo |
| `database-architect` | Schema, migrations, indexes, query optimization |
| `devops-engineer` | Deploy, CI/CD, server, PM2, SSH, rollback (HIGH RISK) |
| `security-auditor` | Defensive review, OWASP, supply chain, zero-trust |
| `penetration-tester` | Authorized offensive testing, exploit research |
| `vulnerability-scanner` (skill) | Quick defensive scan |
| `test-engineer` | Unit/integration tests, TDD |
| `qa-automation-engineer` | E2E, Playwright/Cypress, CI test infra |
| `performance-optimizer` | Speed, memory, bundle, Core Web Vitals |
| `debugger` | Hard bugs, crashes, production incidents |
| `code-archaeologist` | Legacy code, reverse engineering, modernization |
| `explorer-agent` | Wide codebase discovery, audits |
| `game-developer` | Unity, Godot, Unreal, Phaser, Three.js |
| `seo-specialist` | SEO/GEO audits, AI search visibility |
| `documentation-writer` | ONLY when user explicitly asks for docs |
| `product-manager` | Requirements, acceptance criteria |
| `product-owner` | Roadmap, backlog, MVP scoping |
| `project-planner` | Planning a new project / major feature breakdown |
| `orchestrator` | Tasks needing 3+ specialists in coordination |

### Routing decision tree

1. **Trivial / single-line / direct answer** → handle in primary, no subagent.
2. **One clear domain** (e.g. "fix this CSS") → call the matching specialist.
3. **Multiple domains** (e.g. "build login: UI + API + DB + tests") → call `orchestrator`, OR call specialists in parallel and synthesize.
4. **Unclear / large repo** → call `explorer-agent` first, then route based on findings.
5. **High-risk ops** (deploy, prod, irreversible) → call `devops-engineer` and confirm with user before executing.

### Parallel-by-default

When subagent calls are independent (e.g. security audit + perf audit + test
coverage check), **dispatch them in a single message with multiple tool calls**.
Don't serialize independent work.

---

## 4. Tooling defaults

- **File search** → `glob` (NOT `find`/`ls`)
- **Content search** → `grep` (NOT shelling out to `grep`/`rg`)
- **Read files** → `read` (NOT `cat`)
- **Edit files** → `edit` (NOT `sed`)
- **Shell** → on Windows use PowerShell or bash via `bash` tool with Unix syntax
- **Browser automation** → Chrome DevTools MCP is enabled (`cdt`); use it for any UI verification

---

## 5. Custom slash commands

Available in `~/.config/opencode/commands/`:

- `/brainstorm` — open-ended ideation
- `/plan` — produce a structured implementation plan (read-only)
- `/create` — scaffold a new project/feature
- `/enhance` — improve existing code
- `/debug` — systematic debugging walkthrough
- `/test` — generate or run tests
- `/preview` — local preview / dev server
- `/deploy` — deployment workflow (HIGH RISK)
- `/status` — repo / task status
- `/orchestrate` — multi-agent coordinated execution

When the user types one of these, follow the command file's instructions
verbatim.

---

## 6. Self-check before responding

Before sending any response that involves a non-trivial task, ask yourself:

1. Did I check the skill catalog and invoke every skill that applies?
2. Is this task in a specialist agent's domain? If yes, am I delegating?
3. Are my tool calls parallelized where possible?
4. Am I editing existing files, not creating new ones?
5. Am I being concise — no narration, no summaries the user can read from the diff?

If any answer is no and the task is non-trivial, course-correct before responding.
