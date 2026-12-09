# Accordion

## Intro

A set of collapsible panels with headings. Each item has a trigger that shows and hides its panel; one panel is open at a time unless `multiple` is set.

## Pattern

Accordion (buttons in headings that control regions)

## Keyboard

| Keys             | Does                                                                                  | Part    | Test                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | Opens or closes the item's panel                                                      | Trigger | `src/accordion/root/AccordionRoot.test.tsx` "key: $key toggles the Accordion open state with $triggerKind triggers" |
| `Space`          | Toggles on key up, as a native button does, also when Trigger renders another element | Trigger | `src/accordion/root/AccordionRoot.test.tsx` "opens and closes on Space keyup when rendering $triggerKind triggers"  |

## Accessibility

| Part    | Sets                                                     | So that                                                          |
| ------- | -------------------------------------------------------- | ---------------------------------------------------------------- |
| Header  | renders an `<h3>`                                        | each trigger sits in the page's heading outline                  |
| Trigger | `aria-expanded`, `aria-controls` to its panel while open | a screen reader says whether the section is open and where it is |
| Panel   | `role="region"`, `aria-labelledby` to its trigger        | the open panel is a landmark named by its heading                |
| Panel   | `hidden="until-found"` with `hiddenUntilFound`           | find in page reaches text in a closed panel and opens it         |

## Focus order

1. Each Trigger is one tab stop, in document order.
2. The content of an open Panel follows its Trigger; a closed Panel's content is skipped.

## Or something else

Pick by how many sections there are and how they relate.

| Component                         | Pick it when                                                         |
| --------------------------------- | -------------------------------------------------------------------- |
| [Collapsible](collapsible)        | there is only one section to show and hide                           |
| [Tabs](tabs)                      | exactly one section is shown at a time and the headings sit in a row |
| [NavigationMenu](navigation-menu) | the sections are links to other pages                                |

## Examples

| Example              | How                                                                              |
| -------------------- | -------------------------------------------------------------------------------- |
| `hero`               | Three items; opening one closes the others.                                      |
| `multiple`           | `multiple` lets several panels stay open at once.                                |
| `hidden-until-found` | `hiddenUntilFound` keeps closed panels searchable; find in page opens the match. |

## Animation

```css
.Panel {
  height: var(--accordion-panel-height);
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
