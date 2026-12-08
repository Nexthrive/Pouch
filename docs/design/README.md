# Pouch — Design Rules

Rules for everyone who designs or builds UI in Pouch: designers, engineers, reviewers, and any AI tool a team member uses. They are self-contained — no personal tools or plugins required.

**MUST** = required, blocks merge. **SHOULD** = default; deviate only with a written reason in the PR.

## Files
| File | Covers |
|---|---|
| `README.md` | Principles, workflow, review checklist (this file) |
| `design-system.md` | Tokens, theme, typography, spacing, color, components |
| `patterns.md` | Navigation, screen states, forms, lists, money display, motion, copy |
| `accessibility.md` | Screen reader, touch targets, font scaling, contrast, reduced motion |
| `anti-slop.md` | **Mandatory** list of generic / AI-looking patterns to avoid + grep checks |

## Context
- Product: personal money tracker. Users open it many times a day for 5–20 seconds to log a transaction or check a balance. **Speed, clarity, and trust beat decoration.**
- Platform: React Native + Expo (target platforms per `docs/adr/open-decisions.md`). Each platform uses its own idioms (Material on Android, HIG on iOS) unless a documented neutral treatment exists.
- **The design itself is not decided yet**: visual direction (palette, typeface, personality), navigation structure, screen layouts, and flows are open — see `docs/adr/open-decisions.md`. These docs are **constraints and quality rules**, not a design. Until decisions are made, build with system fonts and the existing neutral tokens; don't invent a brand or lock in a layout through code.

## Principles (in priority order)
1. **Task first.** Every screen has one primary job. The primary action is reachable with one thumb and visible without scrolling.
2. **Numbers are the content.** Amounts are the most important thing on screen: legible, aligned, unambiguous (sign + label, not color only).
3. **Platform-native over custom.** Use platform navigation, sheets, menus, pickers, and controls before building custom ones.
4. **Consistency through tokens.** No raw colors, sizes, or spacing in screens — everything comes from the theme.
5. **Every state designed.** Loading, empty, error, success, offline, disabled — not just the happy path.
6. **Restraint.** One memorable element per screen at most; everything else quiet. Decoration must earn its place.
7. **Honest.** No dark patterns, fake urgency, guilt, or manipulation — this is people's money.

Apply UX laws where they fit, don't force them: Hick's (fewer choices per step), Fitts's (big, near-thumb targets for frequent actions), Jakob's (behave like other finance apps users know), Miller/chunking (group fields and lists), recognition over recall (recent categories/accounts), progressive disclosure (advanced fields behind "More"), sensible defaults (today's date, last-used account).

## Workflow
1. **Before designing:** check existing tokens (`apps/mobile/src/constants/theme.ts`) and components (`apps/mobile/src/components/`). Reuse or extend — never create a parallel system.
2. **Plan briefly** for a new screen: primary job, content hierarchy, states, platform components used. A sentence each is enough.
3. **Self-critique against `anti-slop.md`** before opening a PR: if a choice looks like the default you'd produce for *any* app, change it or justify it.
4. **Build**, then run the checks below.

## PR review checklist (UI changes)
Copy into the PR description and tick honestly:
- [ ] Screenshots: Android light + dark (iOS too once supported); small phone (≈360 dp wide) + large text setting.
- [ ] All states shown: loading, empty, error, success (and disabled where relevant).
- [ ] No raw hex / magic numbers in screens; tokens only (`design-system.md`).
- [ ] `anti-slop.md` grep checks run; every hit removed or justified in the PR.
- [ ] Accessibility checklist passed (`accessibility.md`), incl. TalkBack pass on the changed flow.
- [ ] Amounts formatted via shared money utils; sign/label not color-only.
- [ ] Copy follows `patterns.md` → Copy.
- [ ] No new UI dependency without approval.
- [ ] Lint + typecheck + tests pass.

## Sources (public)
- Expo design-system & "native slop" guidance — https://github.com/expo/skills (plugins/expo/skills/expo-design-system)
- Expo animation guidance — https://github.com/expo/skills (plugins/expo/skills/expo-animation)
- Anthropic frontend-design (generic-design tells, copy) — https://github.com/anthropics/skills (skills/frontend-design)
- Laws of UX — https://lawsofux.com
- Material Design 3 — https://m3.material.io · Apple HIG — https://developer.apple.com/design/human-interface-guidelines
- WCAG 2.2 — https://www.w3.org/TR/WCAG22/
