# Collapsible

## Intro

A collapsible panel controlled by a button. Use it for one section that can be shown and hidden.

## Pattern

Disclosure

## Keyboard

| Keys             | Does                                             | Part    | Test                                                                                                           |
| ---------------- | ------------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | Opens or closes the panel                        | Trigger | `src/collapsible/root/CollapsibleRoot.test.tsx` "key: $key should toggle the Collapsible"                      |
| `Enter`, `Space` | Does nothing while the collapsible is `disabled` | Trigger | `src/collapsible/root/CollapsibleRoot.test.tsx` "key: $key does not toggle or call onOpenChange when disabled" |

## Accessibility

| Part    | Sets                                                     | So that                                                          |
| ------- | -------------------------------------------------------- | ---------------------------------------------------------------- |
| Trigger | `aria-expanded`, `aria-controls` to the panel while open | a screen reader says whether the section is open and where it is |
| Panel   | `hidden="until-found"` with `hiddenUntilFound`           | find in page reaches text in the closed panel and opens it       |

## Focus order

1. Trigger is one tab stop.
2. The content of an open Panel follows; a closed Panel's content is skipped.

## Or something else

Pick by how many sections there are.

| Component              | Pick it when                                                      |
| ---------------------- | ----------------------------------------------------------------- |
| [Accordion](accordion) | there are several sections with headings                          |
| [Popover](popover)     | the content should float over the page instead of pushing it down |

## Examples

| Example              | How                                                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`               | A trigger shows and hides a panel that animates its height.                                                                                                       |
| `controlled`         | `open` held in state: the trigger, an Open and a Close button outside the panel and a Done button inside it all change it, and the text under it reads the state. |
| `hidden-until-found` | `hiddenUntilFound` on the Panel: closed, it stays in the page with `hidden="until-found"`, and a find-in-page match opens it.                                     |

## Animation

```css
.Panel {
  height: var(--collapsible-panel-height);
  overflow: hidden;
}

@media (prefers-reduced-motion: no-preference) {
  .Panel {
    transition: height 150ms ease-out;
  }
}

.Panel[data-starting-style],
.Panel[data-ending-style] {
  height: 0;
}
```

With reduced motion there is no transition, and the panel opens and closes at once: Base UI waits only for animations that run.
