# Patterns (constraints, not a design)

The look, layout, navigation structure, and screen flows of Pouch are **not designed yet** (see `docs/adr/open-decisions.md`, design items). This file only sets constraints any future design must satisfy. Don't treat examples here as decided UI.

## Navigation
- Use platform navigation primitives (tab bar, stack, sheets, modal routes) configured through Expo Router — don't rebuild navigation chrome.
- Picking/composing flows use native sheets or modal routes with swipe/back dismissal — not centered custom dialogs.
- Android back button/gesture must always do the expected thing.
- Top-level structure (which tabs/areas exist) is an open decision.

## Frequent actions
Logging a transaction will be the most frequent action, so whatever the final design is:
- It MUST be fast to reach and fast to complete; measure in taps and seconds when reviewing designs.
- Required input kept minimal; optional input progressive (revealed on demand).
- Sensible defaults and recognition over recall (e.g. recently used choices) SHOULD reduce typing.
- Numeric input uses the right keyboard; the submit action is never hidden by the keyboard.
- Prefer Undo over confirmation dialogs for reversible actions.

## Screen states — every data screen MUST handle all four
| State | Rule |
|---|---|
| Loading (first load) | Skeleton matching the real layout when known; otherwise a small inline indicator. No full-screen spinner between every state. |
| Empty | Explain what goes here + one clear next action. Never fake data. |
| Error | Say what failed and what to do, with a retry. Keep stale data visible if available. |
| Data | Refresh without blanking the screen. |
Also: show when the app is offline; disabled controls explain why when not obvious.

## Lists
- Long lists are virtualized.
- Press feedback on full-width rows is a highlight, not a scale/squish.
- Grouping communicates structure (sections, spacing), not boxes around every row.

## Money display (MUST, independent of visual design)
- Always via shared money utils (`@pouch/shared`): locale-aware, correct decimals per currency, no float math.
- Direction (expense/income/transfer) is shown by sign/label/icon; color is only an extra cue.
- Amounts use tabular figures and stay fully visible at large font sizes (no silent truncation).
- Never abbreviate amounts where exact values matter (transaction lists, forms); abbreviations only in summaries/charts with the exact value accessible.

## Forms
- Labels always visible (not placeholder-only). Inline validation near the field; error text says how to fix.
- Keyboard never hides the focused input or submit button.
- Correct keyboard types and autofill hints for auth fields.
- Destructive, irreversible actions use a native confirmation that names the consequence.

## Charts (when they exist)
- Only when they answer a real question; readable without color; accessible text summary.
- No decorative or fake data visualizations.

## Motion & feedback
- Gate by frequency: actions done many times a day → no animation beyond platform defaults. Frequent feedback (press) → subtle, < 150 ms. Occasional (sheets, toasts) → standard platform motion.
- Animate only transform/opacity on the UI thread (Reanimated); never animate layout height per frame.
- Respect reduce-motion — ship together with the animation.
- No entrance animations replaying on every visit; no celebratory effects for routine actions or spending.
- Haptics sparingly, for meaningful confirmations only.

## Copy
- Name things by what users understand, not system terms.
- Buttons say what happens ("Save transaction", not "Submit"/"OK"); an action keeps the same name through the flow.
- Errors: what happened + how to fix; no "Oops!", no vague "Something went wrong" alone.
- Sentence case, plain verbs, no filler, no exclamation marks, no emoji in UI copy.
- Strings kept in one place for translation (language decision pending).
- No guilt or pressure about spending; budget messages are factual.

## Ethics (MUST)
No dark patterns: no fake urgency, confirm-shaming, hidden costs, pre-checked consent, streak guilt, or hard-to-find delete/export. Users can export and delete their data. Persuasion techniques (defaults, social proof, loss framing) only in the user's interest and transparently.
