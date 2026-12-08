# Design system

The visual language (palette, typeface, shapes, personality) is **not decided yet**. This file defines how the system is structured and governed, not what it looks like.

## Single source of truth
- Tokens currently live in **`apps/mobile/src/constants/theme.ts`** (Expo template: `Colors` light/dark, `Fonts`, `Spacing`). This is the system. **MUST** extend it in its own style; **MUST NOT** add a second token file, a second theme provider, or a styling library beside it.
- Styling approach (keep `StyleSheet` + theme vs adopt NativeWind) is an open decision — see `docs/adr/open-decisions.md`. If NativeWind is adopted, tokens move to one place (CSS variables / Tailwind config) via an ADR; the old file is migrated, not kept in parallel.
- Screens and feature components **MUST NOT** contain raw hex colors, raw font sizes, or spacing numbers. Add a token instead (with a reason).

## Color
- Semantic names only: `background`, `surface`, `text`, `textSecondary`, `separator`, `primary`, `danger`, `warning`, `success`, `income`, `expense`… Every token has a **light and dark** value.
- Palette (including how many accent colors) is decided with the visual direction. Whatever it is: limited, named, and status colors (danger/warning/success) used for status only, not decoration.
- `income` / `expense` colors are a **secondary** cue — the sign (`+`/`−`) and label are primary (colorblind users, grayscale).
- Contrast: text ≥ 4.5:1, large text and icons ≥ 3:1, in both themes.
- No gradients for decoration. No pure `#000`/`#fff` written in screens (tokens may resolve to them).

## Typography
- System fonts by default (Roboto on Android, SF on iOS) until a brand typeface is decided by ADR. A custom font requires all needed weights and verified font scaling.
- Use a small, named type ramp (roughly 5–6 styles; names and sizes decided with the design system). Screens use the ramp, never ad-hoc `fontSize`.
- **Amounts use tabular figures** (`fontVariant: ['tabular-nums']`) so digits align in lists.
- Sentence case for titles and buttons. No ALL-CAPS labels except where the platform does it (e.g. Material buttons if chosen).
- Support font scaling — never `allowFontScaling={false}` on content text.

## Spacing & layout
- 4-pt grid. Use the `Spacing` scale; add steps only via the theme.
- Spacing has meaning: **row gap < group gap < section gap**. Never the same padding everywhere.
- Respect safe areas through navigation/headers or `react-native-safe-area-context`, never hard-coded margins.
- Content max width on tablets (`MaxContentWidth`), don't stretch lists edge to edge on large screens.

## Shape & elevation
- Small radius scale (values decided with the visual direction), applied by role — not one big radius on everything.
- Elevation: at most 2–3 tokened levels. Hierarchy comes from typography and grouping, not shadows.
- Separators: hairline (`StyleSheet.hairlineWidth`) with the `separator` token, mainly in lists. No 1-px borders around every container.

## Icons
- One icon family per platform (choice pending; platform-native families such as Material Symbols / SF Symbols are the default candidates), consistent size and weight tokens.
- **No emoji as UI icons.** Category icons come from the icon family; user-chosen emoji for a custom category is content, not chrome.

## Components
- Shared primitives live in `apps/mobile/src/components/ui/` (e.g. buttons, text fields, amount text, list rows, empty/error states — created when actually needed). Feature-specific components live in `src/features/<feature>/components/`.
- Prefer platform components (`@expo/ui`, React Native built-ins, Expo Router headers/tabs/sheets) before custom ones; add community UI libraries only with approval.
- Extract a shared component when a pattern repeats (≈3 uses) or encodes a rule (e.g. `AmountText` encodes money formatting). Don't pre-build a component library "just in case".
- Every interactive component defines all its states: default, pressed, focused, disabled, loading; plus error for inputs.
- Use `Pressable` (never `TouchableOpacity`/`TouchableHighlight`).
- Components take semantic props (`variant="danger"`), not style overrides; avoid boolean-prop explosion — compose instead.
