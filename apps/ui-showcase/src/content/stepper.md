# Stepper

## Intro

The steps of a process, one shown at a time, with the current step marked and the steps before it completed. `Root` holds the current step; `List` renders an `ol` with one `Item` per step, each holding a `Trigger` with an `Indicator`, a `Title` and an optional `Description`, and a `Separator` up to the last step. Each step has a `Panel` with the same `value`, after the list or, in a vertical stepper, inside its `Item`. `Previous` and `Next` move one step, and `Value` reads "Step 2 of 3".

With `linear`, the default, `Next` validates the fields of the current step first: a required field left empty keeps the step, focuses the field and marks the step `data-invalid`. A step that passes is marked completed, and a step past the last completed one cannot be reached until the steps before it are done; an `optional` step does not hold the next ones back. With `linear={false}` every enabled step can be reached. Every `Panel` stays mounted by default, so the values typed in an earlier step are still there when the form is submitted, and a submit with an invalid field in a hidden step shows that step.

The `pattern` picks the semantics. `'list'`, the default, is a list of buttons, each a Tab stop, with `aria-current="step"` on the current one. `'tabs'` is a tablist with one Tab stop and the arrow keys, for steps the reader may move between freely. Items carry `data-current`, `data-completed`, `data-invalid`, `data-optional`, `data-disabled` and `data-unreachable`, and their parts repeat them; the indicator and the separator are drawn from them.

## Pattern

A list of steps, or tabs

## Keyboard

| Keys                      | Does                                                                        | Part    | Test                                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                     | In `'list'`, moves through every step's button; the arrow keys do nothing   | Trigger | `../behavior-tests/src/stepper/Stepper.test.tsx` "puts every Trigger in the Tab sequence and gives the arrow keys no meaning" |
| `Tab`                     | In `'tabs'`, enters the list on the current step's tab                      | List    | `../behavior-tests/src/stepper/Stepper.test.tsx` "focuses the current step's tab on Tab into the list"                        |
| `ArrowRight`, `ArrowLeft` | In `'tabs'`, moves to the next or previous tab without changing the step    | List    | `../behavior-tests/src/stepper/Stepper.test.tsx` "moves focus with Right and Left without changing the step"                  |
| `ArrowDown`, `ArrowUp`    | In vertical `'tabs'`, moves to the next or previous tab                     | List    | `../behavior-tests/src/stepper/Stepper.test.tsx` "moves with Down and Up, not Right, when vertical"                           |
| `Home`, `End`             | In `'tabs'`, moves to the first or last tab                                 | List    | `../behavior-tests/src/stepper/Stepper.test.tsx` "moves to the first and last tab with Home and End"                          |
| `Enter`, `Space`          | In `'tabs'`, shows the focused tab's step, validating the current one first | Trigger | `../behavior-tests/src/stepper/Stepper.test.tsx` "activates the focused tab with $name on keydown"                            |

## Accessibility

| Part        | Sets                                                                                                                                                       | So that                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| List        | the native `ol`; `role="tablist"` in `'tabs'`, with `aria-orientation` when vertical                                                                       | the steps are read as a numbered list, or as tabs; a development build warns without a name                  |
| Item        | the native `li`; `role="presentation"` in `'tabs'`                                                                                                         | the count of steps comes from the list                                                                       |
| Trigger     | a `button` with `aria-current="step"` on the current step in `'list'`, or `role="tab"` with `aria-selected` in `'tabs'`; `aria-disabled` while unreachable | the current step is announced, and a step that cannot be reached says so                                     |
| Title       | the Trigger's name, plus a visually hidden ", completed", ", error" or ", optional"                                                                        | a step's state is read with its name, not only shown by its color or icon                                    |
| Description | the Trigger's `aria-describedby`                                                                                                                           | the hint is read after the name                                                                              |
| Indicator   | `aria-hidden`                                                                                                                                              | the number and the check are not read twice                                                                  |
| Separator   | `aria-hidden`                                                                                                                                              | the line between steps is for sight                                                                          |
| Panel       | `role="group"` named by its Title, `tabindex="-1"`; a `tabpanel` in `'tabs'`; `hidden` and `inert` while not current                                       | focus can move to the new step, and a hidden step's fields are out of reach                                  |
| Root        | one polite `role="status"` region after the stepper, always mounted                                                                                        | a change of step is announced ("Step 2 of 3: Shipping"), since readers do not announce `aria-current` moving |

- Labels: the state texts, the announcements and the text of `Value` come from `labels`, so a translated app passes its own.
- Focus: after `Next` or `Previous`, focus moves to the new `Panel` (or its `initialFocus`); a refused `Next` focuses the first invalid field, or the status region says the step is not complete when no field took it.
- Target size: the examples draw each step's button at least 32 CSS px high and Back and Continue 40 px, over the 24 px of WCAG 2.5.8.
- Screen readers: the roles and states are those of an HTML ordered list with `aria-current="step"` and of the WAI-ARIA tabs pattern; how VoiceOver, NVDA, JAWS and TalkBack read the state texts and the announcements has not been tested by hand.
- Server rendering: the current step, the hidden panels and the empty status region are rendered on the server.

## Focus order

1. In `'list'` every step's button is a Tab stop, in the list's order, then the panel's fields, then `Previous` and `Next`.
2. In `'tabs'` the list is one Tab stop on the current step's tab; the arrow keys, `Home` and `End` move between tabs, and `Enter` or `Space` shows one.
3. `Previous` and `Next` stay focusable at their bounds, with `aria-disabled`, so a reader does not lose their place.

## Or something else

| Component                | Pick it when                                                            |
| ------------------------ | ----------------------------------------------------------------------- |
| [Tabs](tabs)             | the panels are views of the same thing, with no order and no completion |
| [Accordion](accordion)   | the sections stack and more than one may be open                        |
| [Progress](progress)     | only how far a task has gone is shown, with nothing to move through     |
| [Pagination](pagination) | the pages are of one long list, not the parts of a process              |

## Examples

| Example    | How                                                                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A checkout in three steps with Back, `Value` and Continue below the panels; each step completed by `Next`.                                                     |
| `tabs`     | `pattern="tabs"` with `linear={false}`: four steps of a new project, one `optional`, moved between with the arrow keys; the controlled `value` is shown below. |
| `form`     | A sign-up inside a Form: `Next` refuses a step while its required field is empty and focuses it, and the last step submits every step's values.                |
| `vertical` | `orientation="vertical"`: each step's panel under its title, with a `Description` and Back and Continue inside the panel; the last step is `optional`.         |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .StepperPanel {
    transition:
      opacity 200ms,
      transform 200ms;
  }
}

.StepperPanel[data-starting-style][data-activation-direction='forward'] {
  opacity: 0;
  transform: translateX(16px);
}

.StepperPanel[data-starting-style][data-activation-direction='backward'] {
  opacity: 0;
  transform: translateX(-16px);
}
```

With reduced motion there is no transition and the new step shows at once: Base UI waits only for animations that run. The indicator's check and the separator's color change with the step's data attributes and need no animation.
