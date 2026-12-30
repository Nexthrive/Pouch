# Pouch — Agent Guide (index)

Money tracker app: Expo/React Native mobile + modular-monolith API in one pnpm monorepo.
Respond to the user in Indonesian; write code, commits, and identifiers in English.

> Status: **Phase 0.** `apps/mobile` initialized (Expo SDK 58 default template, untouched). `apps/api` initialized (Hono 5 `nodejs` template, untouched) and on hold: the MVP is local only (ADR 003). Monorepo root, CI, and `packages/shared` (money utils, base schemas) are in place. Items marked *(provisional)* await user confirmation — see `docs/adr/open-decisions.md`.

These rules are **mandatory**. If a rule conflicts with a user instruction, follow the user and say which rule you are overriding.

---

## 1. Explore freely (not restricted)
Exploration is encouraged and needs no permission:
- Read any file in the repo, `docs/`, configs, lockfiles, `node_modules` sources, and official docs on the web.
- Run **read-only** commands: `git status/log/diff`, `ls`, grep/search, `--version`, `expo-doctor`, `tsc --noEmit`, lint, tests.
- Explore as widely as needed to understand context before changing anything. Prefer understanding over guessing.

Exploration stays read-only: it must not create, edit, delete, install, or change git state.

## 2. Act strictly (restricted)
### Scope
- Do **only** what the user asked. No extra files, folders, features, refactors, or "while I'm here" fixes.
- If you notice something else worth doing, **mention it** in the report — don't do it.
- "Init X" means init X only. "Plan" means write a plan, not code. "Explain" means no edits.
- If the request is ambiguous and interpretations differ materially, ask **before** acting.

### Requires explicit user approval
- Installing/removing system tools or global packages.
- Adding/removing/upgrading project dependencies (state package + reason first).
- Creating new top-level folders, apps, or packages.
- Deleting or moving files you did not create in the current task.
- DB migrations, anything touching auth, balances, transfers, money utils (L2).
- `git commit`, `push`, branch creation, merge, rebase, reset, stash, PRs.
- Changing an accepted ADR or an open decision.

### Forbidden
- Placing agent/tool config inside app folders (`AGENTS.md`, `CLAUDE.md`, `.claude/`, `.cursor/`, etc.). Agent docs live in `docs/agents/` only. If a generator creates them, report it and ask before deleting/merging.
- Committing secrets, `.env`, keys, DB dumps, build output.
- Working on `main` for code changes.
- **Any co-author / co-contributor / AI attribution** in commits, PRs, or merges — see section 2a.
- Editing generated folders (`android/`, `ios/`, applied migrations) by hand.
- Claiming a check passed without running it. Claiming a fix without verifying it.
- Silently changing tech-stack choices or adding libraries not in `docs/architecture/tech-stack.md`.

### 2a. Commit, push, PR, merge — authorship
Applies even when the user explicitly asks to commit/push/PR/merge:
- Author and committer = the user's own git identity only (`git config user.name` / `user.email`). Never change or override it.
- **No `Co-Authored-By:` / `Co-authored-by:` trailers**, no `Signed-off-by` for an agent, no "Generated with …", "🤖", or any AI/agent/tool mention in commit messages, PR titles/bodies, PR comments, or merge commit messages.
- Squash/merge: write the merge message explicitly (`gh pr merge --squash --subject "..." --body "..."`) so GitHub doesn't auto-append co-author trailers from the commits.
- Don't add assignees, reviewers, or collaborators unless the user names them.
- Before pushing, verify: `git log --format='%an <%ae>%n%B' origin/main..HEAD` shows only the user and no co-author lines. If any exist, stop and report — don't rewrite history without approval.

### Before editing
1. Check `git status`; never overwrite uncommitted work you didn't make.
2. Read the relevant docs from the table below.
3. For L1/L2 tasks, state a short plan (files + approach) first.

### After editing
- Run the relevant checks (lint, typecheck, tests, build — whichever exist for the touched area).
- Update docs if behavior, structure, or commands changed.
- After 2 failed attempts at the same fix, stop and change hypothesis or ask.

## 3. Output / report format
Every task ends with a short report (Indonesian), moderately detailed — enough to see exactly what happened without reading the diff:

```
**Dikerjakan**
- <aksi> — `path/file` (alasan singkat)
- ...

**Perintah & hasil**
- `command` → hasil singkat (lolos / gagal + pesan inti)

**Tidak dikerjakan / catatan**
- hal yang ditemukan tapi di luar scope, risiko, asumsi, check yang belum dijalankan

**Rollback**: cara membatalkan (1 baris)
**Selanjutnya**: 1 saran langkah berikut (opsional)
```
- List every file created, modified, deleted, or moved.
- Be factual: report errors as-is, don't hide failures.
- Don't paste full tool output or full file contents; summarize.

---

## Read before working
| When you… | Read |
|---|---|
| Start any task | this file + `docs/process/risk-levels.md` |
| Touch tech/deps | `docs/architecture/tech-stack.md` |
| Create/move files | `docs/architecture/repo-structure.md` |
| Work on API | `docs/agents/api.md`, `docs/architecture/backend.md` |
| Work on mobile | `docs/agents/mobile.md`, `docs/architecture/mobile.md` |
| Work on shared package | `docs/agents/shared.md` |
| Touch any UI (screens, components, styles, copy) | `docs/design/README.md` + `docs/design/anti-slop.md` (mandatory), others in `docs/design/` as relevant |
| Touch amounts, balances, transfers | `docs/domain/money-rules.md` (mandatory) |
| Touch DB schema/migrations | `docs/domain/data-model.md` |
| Write tests | `docs/conventions/testing.md` |
| Commit/branch | `docs/conventions/git.md` |
| Plan features | `docs/process/roadmap.md` |

Full doc map: `docs/README.md`.

## Domain non-negotiables
1. Money = integer minor units + ISO 4217 currency. Never float math.
2. On the server, every user-data query is scoped by `user_id`. The MVP has no accounts, so the local database has none.
3. Transfers = two linked rows in one DB transaction.
4. Validate input with shared zod schemas from `packages/shared`.
5. Done = lint + typecheck + test + build pass (whichever exist). Typecheck alone is not done.

## Updating docs
- A resolved decision → new ADR in `docs/adr/`, then update affected docs.
- Real scripts exist → update `docs/conventions/commands.md`.
- Keep this file an index + rules; put detail in other `docs/` files.
