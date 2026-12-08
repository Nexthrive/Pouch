# Anti-slop rules (mandatory)

"Slop" = UI that looks like the default output for *any* app — generic, templated, or AI-generated — instead of designed for Pouch's users and task. Every UI PR **MUST** pass this file. A listed pattern is allowed only with a one-line justification in the PR explaining why it serves this specific screen.

This file says what to **avoid**; it does not define what Pouch looks like (that is still open — see `docs/adr/open-decisions.md`).

The test for any choice: *would I have produced the same thing for a random to-do or fitness app?* If yes, it's a default, not a decision — change it or justify it.

## A. Native app tells (React Native / Expo)
| # | Tell | Do instead |
|---|---|---|
| A1 | **Web modal** — centered custom dialog for picking/composing | Native sheet / modal route with swipe/back dismissal; native alert only for rare irreversible actions |
| A2 | **X-button-only sheet** — no grab handle, no swipe/back to dismiss | Platform sheet with detents; Cancel/Done where the platform puts them |
| A3 | **Emoji iconography** — 💰🔥⚙️ as tabs, buttons, empty-state art | One icon family per platform |
| A4 | **Gradient hero** — decorative gradient/balance card pushes the task below the fold | Useful content and primary action first; plain balance display |
| A5 | **Floating pill tab bar** — custom rounded, shadowed, hovering tab bar | Platform tab bar |
| A6 | **"Inter everywhere"** — random downloaded font | System font until a brand font is decided by ADR |
| A7 | **Everything's a card** — every row/section in its own rounded shadowed card; cards in cards | Grouped lists, background contrast, hairline separators |
| A8 | **Shadowboxing** — heavy shadows (opacity ≥ 0.15, radius ≥ 10) for hierarchy | 2–3 tokened elevations; hierarchy via type + grouping |
| A9 | **Wireframe borders** — 1-px gray border around every container | Spacing and surface contrast; hairlines only as list separators |
| A10 | **`Alert` for everything** — confirming routine actions, reporting success, field validation | Undo for reversible actions; inline errors; UI updates on success |
| A11 | **Hand-rolled header** — `headerShown: false` + custom title/back | Configure the stack header |
| A12 | **16-everything** — same padding at every level | Spacing scale: row < group < section |
| A13 | **Squish reflex** — `scale(0.96)` on every touchable, `TouchableOpacity` flashes | `Pressable` with per-role feedback; rows highlight |
| A14 | **Grand entrance** — staggered fade-in on every list/visit | Entrance motion only for rare/first-time moments |
| A15 | **Onboarding carousel** of promo slides before the app is usable | Go straight to useful content; onboarding only for required setup |
| A16 | **Cross-platform costume** — iOS chevrons/large titles on Android, FAB on iOS | Each platform's idiom, or a documented neutral choice |
| A17 | **Safe-area collision / `marginTop: 50` hacks** | Headers/tab bars or safe-area insets |
| A18 | **Dark-mode amnesia** — hard-coded `#fff`/`#000`/grays | Semantic tokens with light/dark values |
| A19 | **Spinner blink** — full-screen spinner between states; "No data" flashing before first load | Four-state screens (`patterns.md`) |
| A20 | **Keyboard blindness** — input or Save hidden behind the keyboard | Keyboard-aware layout, Save above keyboard |
Source: expo/skills `expo-design-system/references/native-slop.md` (MIT).

## B. Generic visual tells
| # | Tell | Do instead |
|---|---|---|
| B1 | Purple/blue gradient as "brand"; gradient washes as decoration | Solid surfaces; one accent from the token set |
| B2 | Near-black background + single neon accent (acid green / vermilion) | Decide palette by ADR, grounded in the product |
| B3 | Warm cream background + serif display + terracotta accent | Same — a default, not a choice |
| B4 | **SaaS-card kit** — identical rounded cards, one radius everywhere, same soft gray shadow | Varied, purposeful grouping; radius scale |
| B5 | ALL-CAPS tracked "eyebrow" label above every heading | Clear headings; labels only when they carry information |
| B6 | Meta joined by middle dots everywhere ("Food · BCA · Today") as decoration | Structured secondary line; dots only if it reads best |
| B7 | `→` appended to every button/link | Clear verb labels |
| B8 | Numbered markers (01 / 02 / 03) on content that isn't a sequence | Numbers only for real steps |
| B9 | Big number + tiny label + gradient accent as the default stat treatment | Show the number plainly with context (vs last month, budget) |
| B10 | Accenting one word in a heading (italic/colored) | Plain heading |
Source: anthropics/skills `frontend-design` (calibration list of generated-design traits).

## C. Fintech-specific tells
| # | Tell | Do instead |
|---|---|---|
| C1 | Glassmorphism "credit card" balance hero | Legible balance without decorative treatment |
| C2 | Fake sparklines / decorative trend charts with no real data | Charts only with real data answering a question |
| C3 | Green "money up" arrows and red panic colors everywhere | Neutral presentation; sign + label first |
| C4 | Confetti/celebration for logging an expense | No celebration for routine actions |
| C5 | Crypto-dashboard look (dark neon, glows, tickers) | Calm, readable, trustworthy UI |
| C6 | Gamified pressure: streaks, "don't lose your progress", guilt copy | Factual, user-controlled reminders |
| C7 | Placeholder data that looks real (fake transactions, "John Doe", lorem ipsum) shipped or in screenshots | Real empty states; realistic test data only in dev |

## D. Copy tells
"Oops!" / "Uh-oh" · "Something went wrong" with no next step · emoji in UI text · exclamation marks · marketing slogans inside the app ("Take control of your finances 🚀") · Title Case Everywhere · "Submit"/"OK" as button labels · vague "Are you sure?" dialogs. See `patterns.md` → Copy.

## E. Grep checks (run before every UI PR)
Run from repo root; every hit must be removed or justified in the PR.
```bash
git grep -nE "Touchable(Opacity|Highlight|WithoutFeedback)" -- apps/mobile/src        # A13
git grep -nE "<Modal\b" -- apps/mobile/src                                            # A1
git grep -nE "Alert\.alert" -- apps/mobile/src                                        # A10
git grep -nE "headerShown:\s*false" -- apps/mobile/src                                # A11
git grep -nE "LinearGradient|experimental_backgroundImage|linear-gradient" -- apps/mobile/src  # A4/B1
git grep -nE "#[0-9a-fA-F]{3,8}\b" -- apps/mobile/src ':!apps/mobile/src/constants/theme.ts'  # A18 raw colors
git grep -nE "fontFamily|fontSize:\s*[0-9]" -- apps/mobile/src ':!apps/mobile/src/constants/theme.ts'  # A6 / ad-hoc type
git grep -nE "marginTop:\s*[4-9][0-9]|paddingTop:\s*[4-9][0-9]" -- apps/mobile/src    # A17
git grep -nE "FadeIn(Down|Up)?\.delay|entering=" -- apps/mobile/src                   # A14
git grep -nE "allowFontScaling=\{false\}" -- apps/mobile/src                          # a11y
git grep -nE "Oops|Something went wrong|lorem ipsum|John Doe" -i -- apps/mobile/src   # D / C7
git grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" -- apps/mobile/src              # A3 emoji (needs PCRE)
```
`git grep` only searches tracked files — add `--untracked` (e.g. `git grep --untracked -nE ...`) to include new files. Works the same in PowerShell, bash, and zsh. The emoji check needs git built with PCRE (Git for Windows has it).

## F. Self-critique pass (before requesting review)
1. Squint at the screenshot: is the primary job obvious in 2 seconds?
2. Remove one decorative element. Did anything get worse? If not, keep it removed.
3. Compare with the platform's own apps (Settings, Google Wallet / Apple Wallet): does it feel at home?
4. Check every item in A–D; write a justification for any kept tell.
