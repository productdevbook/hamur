# AgentAvatar

## Intro

A small face that shows what an agent is doing. [Avatar](avatar) is a picture of a person or a place; `AgentAvatar` is a state. `Root` takes the `state` (`idle`, `listening`, `thinking`, `working`, `speaking`, `done`, `error` or `asleep`) and names the agent with `name`; `Face` draws the face on a canvas. The Root renders a visually hidden status region as its last child, and `Face` is optional: anything else in the Root can read `data-state` and `data-motion` and show its own picture. The `custom` example does this with three inline SVG pictures, a cat, a lamp and a sound wave, each its own Root named "Cat", "Lamp" or "Voice", that CSS changes on `data-state` and slows on `data-motion='calm'`; `data-motion='still'` stops them.

Each state has a face of its own, so the state is never carried by colour alone. The face is drawn in `--agent-avatar-color`, or in the CSS `color` when that is not set, and takes its size from the CSS of the Root, so dark mode, themes and contrast stay in your stylesheet. `motion` is `auto`, `full`, `calm` or `still`: `auto` follows the person's reduced motion setting while the page is open, and uses `calm` when it is set. `calm` is slower and keeps the eyes, mouth and bars without the hops, tilts and shakes; `still` draws one frame per state. `speed` multiplies the pace, and `0` is `still`. `seed` moves the blinks so a row of avatars does not move together, and `look` turns the eyes, `x` and `y` from -1 to 1, from your own pointer or caret listener. No blink or pulse repeats more than twice a second (WCAG 2.3.1).

`labels` translate the texts: one per state, with `{name}` for the name, and `name` for the default name. A key that is not a state names a state of your own, which draws the face of `idle`. When the avatar is the only place a state shows, a change is said in the status region: politely, after the state has held for `announceDelay` milliseconds (1000), never for the first state, `done` and `error` at once, and `idle` and `asleep` only after a state that was said. `announce={false}` turns it off when the page already prints the state, and `decorative` removes the role and the name, and hides the region, when the state is in text beside the face. Moving content that runs for more than five seconds needs a way to stop it (WCAG 2.2.2): offer a pause in your app that sets `motion="still"`.

## Pattern

An image with a name that changes with its state, and a polite status region

## Keyboard

Agent Avatar has no keys. Nothing in it is operable and nothing takes focus.

## Accessibility

| Part      | Sets                                                                                                                         | So that                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Root      | a `div` with `role="img"`, an `aria-label` made of the name and the state's text ("Researcher is thinking"), `data-state` and `data-motion` | the avatar is one image with a name that says who it is and what it is doing                       |
| Face      | a `canvas` with `aria-hidden="true"`, `data-state` and `data-motion`                                                         | the dots are never reached by a screen reader                                                      |

- Status region: `role="status"`, polite and atomic, visually hidden, always mounted and empty until a state holds, so a state is said once without moving focus (WCAG 4.1.3). With `decorative` it has no role or live attributes and is `hidden`.
- Decorative: no role and no name on the Root, `aria-hidden="true"`, so an avatar next to a line that says the state is not read twice.
- Name: `aria-label` or `aria-labelledby` on the Root replaces the generated name.
- Contrast: the face is drawn in your colour on your background, so the 3:1 contrast of WCAG 1.4.11 is the job of your CSS.
- Server rendering: the server writes the Root, its name and the empty status region; the canvas paints on the client.
- Screen readers: how VoiceOver, NVDA and JAWS read the name and the announcements has not been tested by hand.

## Focus order

1. Agent Avatar takes no part in the Tab order.
2. A state change never moves focus.

## Or something else

| Component            | Pick it when                                                          |
| -------------------- | --------------------------------------------------------------------- |
| [Avatar](avatar)     | the picture is a person or a place, not a state                       |
| [Progress](progress) | the work has a value to show, not only a kind                         |
| [Toast](toast)       | the result needs a visible message that outlasts the avatar's state   |

## Examples

| Example  | How                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| `hero`   | An avatar with a name and a row of buttons that set its state; the buttons say the state, so it is silent.  |
| `states` | The eight states side by side, each named under its face.                                                   |
| `custom` | No Face: three Roots, a cat, a lamp and a voice of equalizer bars, each an inline SVG that CSS on `data-state` and `data-motion` changes. The cat's ears twitch while it listens, its eyes look aside while it thinks, its tail swishes while it works and it sleeps with a "z"; the lamp pulses while it thinks, shines while it works, sends out rays when done and turns red on an error; the voice's bars rise while it speaks, a dot travels while it thinks, and a check or an x ends it. |

## Animation

```css
.AgentAvatar {
  --agent-avatar-color: oklch(0.6 0.2 260);
  width: 7rem;
  height: 7rem;
}
```

Agent Avatar has no open or close state. The face animates itself on one shared frame loop, which stops while the tab is hidden; `data-state` and `data-motion` are on the Root and the Face for CSS that follows them.
