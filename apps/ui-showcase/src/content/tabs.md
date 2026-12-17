# Tabs

## Intro

A component for toggling between related panels on the same page. One tab is active at a time and shows its panel; an indicator can follow the active tab.

Tabs that save to a server take `valueChangeAction`: an async function called after `onValueChange` with the new value and the same details, plus a `signal`. While its promise is pending, the tabs show the new value and every part gets `data-pending`. The action runs for a change the user makes, not for the automatic fallback to an enabled tab. When it resolves, the value is kept; when it rejects or throws, the tabs show the last confirmed value again and `onActionError` is called with the reason (without it, the browser's reportError gets it). A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled tabs shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<Tabs.Root
  defaultValue="overview"
  valueChangeAction={async (tab, { signal }) => {
    const response = await fetch('/api/last-tab', {
      method: 'PUT',
      body: JSON.stringify({ tab }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The tabs are back to the last saved tab.')}
>
  <Tabs.List>
    <Tabs.Tab value="overview">Overview</Tabs.Tab>
    <Tabs.Tab value="billing">Billing</Tabs.Tab>
  </Tabs.List>
</Tabs.Root>
```

## Pattern

Tabs (manual activation by default)

## Keyboard

| Keys                      | Does                                                                                                    | Part | Test                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowLeft` | Moves focus to the next or previous tab without activating it (`ArrowDown` and `ArrowUp` when vertical) | List | `src/tabs/root/TabsRoot.test.tsx` "moves focus to the next tab without activating it"                                  |
| `ArrowRight`, `ArrowLeft` | With `activateOnFocus`, moves focus and activates the tab                                               | List | `src/tabs/root/TabsRoot.test.tsx` "moves focus to the next tab while activating it"                                    |
| `ArrowRight`              | From the last tab, wraps to the first while `loopFocus` is on                                           | List | `src/tabs/root/TabsRoot.test.tsx` "moves focus to the first tab without activating it if focus is on the last tab"     |
| `Home`                    | Moves focus to the first tab                                                                            | List | `src/tabs/root/TabsRoot.test.tsx` "when `activateOnFocus = false`, moves focus to the first tab without activating it" |
| `End`                     | Moves focus to the last tab                                                                             | List | `src/tabs/root/TabsRoot.test.tsx` "when `activateOnFocus = false`, moves focus to the last tab without activating it"  |
| `Enter`, `Space`          | Activates the focused tab                                                                               | Tab  | `src/tabs/tab/TabsTab.test.tsx` "activates the focused tab with %s when `activateOnFocus` is false"                    |

## Accessibility

| Part      | Sets                                                          | So that                                                                 |
| --------- | ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| List      | `role="tablist"`, `aria-orientation="vertical"` when vertical | a screen reader announces a set of tabs and which arrow keys move in it |
| Tab       | `role="tab"`, `aria-selected`, `aria-controls` to its panel   | each tab is read with its state and tied to its panel                   |
| Panel     | `role="tabpanel"`, `aria-labelledby` to its tab               | the panel is read with the tab's name                                   |
| Panel     | `tabindex="0"` while active                                   | keyboard users can reach a panel that has no focusable content          |
| Indicator | `role="presentation"`                                         | the moving highlight is not read                                        |

- Pending sets no `aria-busy` and announces nothing, and pending tabs stay focusable and operable.
- A rejected action rolls the tabs back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The list is one tab stop: the active tab.
2. Arrow keys, `Home` and `End` move between tabs; `Enter` or `Space` activates one unless `activateOnFocus` is on.
3. The active Panel has `tabindex="0"`, so the next `Tab` reaches it when it has no focusable content.

## Or something else

Pick by how the content is split.

| Component                         | Pick it when                                               |
| --------------------------------- | ---------------------------------------------------------- |
| [Accordion](accordion)            | the sections stack and more than one may be open           |
| [ToggleGroup](toggle-group)       | the buttons change a setting rather than which panel shows |
| [NavigationMenu](navigation-menu) | each entry goes to another page                            |

## Examples

| Example           | How                                                                 |
| ----------------- | ------------------------------------------------------------------- |
| `hero`            | Three tabs with an Indicator that slides under the active one.      |
| `animated-panels` | Panels slide in from the side given by `data-activation-direction`. |

## Animation

```css
.Indicator {
  left: var(--active-tab-left);
  width: var(--active-tab-width);
}

@media (prefers-reduced-motion: no-preference) {
  .Indicator {
    transition:
      left 200ms,
      width 200ms;
  }
}

.Panel[data-starting-style][data-activation-direction='right'] {
  transform: translateX(100%);
}
```

With reduced motion the indicator jumps to the active tab and panels switch at once.
