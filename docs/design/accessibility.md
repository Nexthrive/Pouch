# Accessibility (React Native)

Target: WCAG 2.2 AA where applicable to native apps, plus Android/iOS platform guidance. All items are **MUST** unless stated.

## Semantics
- Every interactive element has `accessibilityRole` (`button`, `link`, `switch`, `tab`, `header`…) and an `accessibilityLabel` when its visible text/icon isn't self-explanatory. Icon-only buttons always have a label.
- State via `accessibilityState` (`disabled`, `selected`, `checked`, `busy`, `expanded`).
- Screen titles/section headers use `accessibilityRole="header"`.
- Transaction rows read as one sentence: e.g. "Food, expense, minus Rp 25.000, BCA, today 12:30" — group with `accessible` on the row and a composed label.
- Amounts read correctly: label with the formatted value and the word "expense"/"income", not just "minus".

## Touch
- Targets ≥ 48×48 dp (Android) / 44×44 pt (iOS); use `hitSlop` for small visual icons.
- Frequent actions placed within thumb reach; destructive actions not adjacent to frequent ones.
- No gesture-only actions: swipe-to-delete must have a visible alternative (menu/button).

## Text & color
- Support system font scaling up to at least 200%; layouts reflow (wrap, stack) instead of truncating amounts. Never disable font scaling on content.
- Contrast: text ≥ 4.5:1, large text/icons/focus indicators ≥ 3:1, in light and dark mode.
- Never convey meaning by color alone (income/expense, errors, budget status) — add sign, icon, or text.

## Focus & order
- Logical reading/focus order matches visual order; when a sheet/modal opens, focus moves into it and returns on close.
- Errors are announced (`AccessibilityInfo.announceForAccessibility` or live region) and associated with their field.
- Loading changes announced when they replace content.

## Motion
- Respect reduce-motion: disable non-essential animation, replace movement with opacity or nothing.
- No flashing content (> 3 flashes/second).

## Testing (per UI PR)
- TalkBack pass on the changed flow (VoiceOver once iOS is in scope).
- Largest font size setting: no clipped amounts or overlapping text.
- Dark mode + light mode contrast check.
- Keyboard/switch access: can complete the flow with an external keyboard (Tab/Enter) where applicable.
- RNTL tests query by role/label (`getByRole`, `getByLabelText`) — which also verifies labels exist.
