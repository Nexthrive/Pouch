# Git

- Never work on `main`. Branch: `feat/…`, `fix/…`, `chore/…`, `docs/…`, `refactor/…`, `test/…`.
- Conventional Commits in English, scoped by app/module: `feat(api/transactions): add transfer endpoint`.
- One logical change per commit. Check `git status` + `git diff --staged` before committing; stage files by name.
- Never commit `.env`, secrets, DB dumps, build output, `node_modules`.
- Use the user's git identity only. **No `Co-Authored-By` / co-contributor trailers or AI attribution** in commits, PR titles/bodies, or merge messages — even when the user asks to push/PR/merge. Full rules: `docs/agents/README.md` §2a.
- Squash merges: pass an explicit `--subject`/`--body` so GitHub doesn't add co-author trailers automatically.
- Ask the user before commit, push, PR, merge, or history rewrite.
- PR body: what & why, how tested, how to roll back.
