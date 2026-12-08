# Docs map

```
docs/
├─ README.md                  this file
├─ agents/
│  ├─ README.md               agent entry point: index + non-negotiables
│  ├─ api.md                  rules for apps/api
│  ├─ mobile.md               rules for apps/mobile
│  └─ shared.md               rules for packages/shared
├─ architecture/
│  ├─ tech-stack.md           chosen stack + rationale
│  ├─ repo-structure.md       full directory tree + placement rules
│  ├─ backend.md              API modules, layers, errors, auth
│  └─ mobile.md               Expo app structure, state, UI rules
├─ design/                    UI/UX rules for the whole team (not a design)
│  ├─ README.md               principles, workflow, PR checklist
│  ├─ design-system.md        tokens & component governance
│  ├─ patterns.md             constraints: states, forms, money display, motion, copy, ethics
│  ├─ accessibility.md        React Native a11y rules + testing
│  └─ anti-slop.md            mandatory: generic/AI-looking patterns to avoid + grep checks
├─ domain/
│  ├─ money-rules.md          amounts, currency, transfers, balances, time
│  └─ data-model.md           draft ERD / tables
├─ conventions/
│  ├─ coding.md               TS style, naming, imports
│  ├─ testing.md              test layers + what must be tested
│  ├─ commands.md             dev/build/test commands
│  └─ git.md                  branches, commits, PRs
├─ process/
│  ├─ risk-levels.md          L0/L1/L2 + review gates
│  └─ roadmap.md              phases + scope
└─ adr/
   ├─ README.md               how to write ADRs
   ├─ 000-template.md
   └─ open-decisions.md       unresolved choices
```

Agents start at `docs/agents/README.md`.
