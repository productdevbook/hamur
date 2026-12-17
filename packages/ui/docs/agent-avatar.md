# Agent Avatar

A face drawn on a canvas that shows what an agent is doing: idle, listening, thinking, working, speaking, done, error or asleep.

## Usage

Put an `AgentAvatarFace` in `AgentAvatar` and give the Root the agent's `state`, and its `name`. The Root is an `img` named by the agent and its state (the texts come from `labels`, in English by default) with a polite status region that says a state once it has held for `announceDelay`; turn that off with `announce={false}` where the page already prints the state, or set `decorative` where the page says it in text. `motion` is `auto` by default and follows the reduced motion setting, `speed` and `seed` pace the animation and keep a row of avatars from moving together, and `look` points the eyes at anything you wire it to. The drawing, the timing and the announcements come from the headless [Agent Avatar](/docs/agent-avatar).

## Examples

| Example | Shows                                                                       |
| ------- | --------------------------------------------------------------------------- |
| Default | The Researcher avatar thinking, with a button for each of the eight states. |

## Notes

The Root is a 112 pixel disc on `muted` with the face in `foreground`, at least 4.5:1 (WCAG 1.4.11). The face changes shape with each state, so no state is told by colour alone: `error` also takes `destructive` and `asleep` `muted-foreground`, on top of the shape and the name in the accessible label (WCAG 1.4.1). The canvas is hidden from assistive technology; the Root carries the name. Size the avatar with `className` (`size-10` to `size-40`); the face scales with it. Under `motion="calm"` or `still`, and under `prefers-reduced-motion` with `auto`, the hops, tilts and shakes stop. This item takes the component ID as its slug and one name per part.
