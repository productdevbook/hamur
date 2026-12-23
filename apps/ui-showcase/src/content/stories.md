# Stories

## Intro

One group of timed items, such as the stories of one person: the current item is shown, a bar fills, and the next one follows. A tap on `Previous` or `Next` goes back or on without stopping the playback, and pressing and holding pauses the current item until the finger lifts. An item lasts as long as the first `video` or `audio` in it, else for its `duration`, else for the Root's (5000 ms); both props are in milliseconds, and the clock starts once the item's images have loaded.

It is inline. Put the Root in a [Dialog](dialog) for a full-screen viewer; the tray of avatars, which stories were seen and the move to the next person are your app's, through `onItemSeen`, `onComplete` and `onStartReached`. A Root is one group, and `onItemSeen` reports each index once in its lifetime: for another person, or a feed whose stories moved, mount a new Root, such as with another `key`.

The platform alone is often enough. One clip needs a `video` with `controls`, or [Media Player](media-player). Pictures the reader moves through at their own pace need CSS scroll snap, or [Carousel](carousel). Use Stories only where the content has to advance by itself.



## Pattern

No pattern of its own: the rotation rules of the APG Carousel, with buttons as tap zones. Unlike a carousel, hover does not pause it and navigation does not stop it

## Keyboard

| Keys | Does | Part | Test |
| --- | --- | --- | --- |
| `ArrowLeft`, `ArrowRight` | Go back and on while focus is inside the Root | Root | `../../ui/src/stories/Stories.test.tsx` "steps with the arrows in ltr" |
| `ArrowLeft`, `ArrowRight` | Are swapped in a right-to-left layout | Root | `../../ui/src/stories/Stories.test.tsx` "steps with the arrows in rtl" |
| `ArrowLeft`, `ArrowRight` | Are left to a text field, and to a key held with a modifier | Root | `../../ui/src/stories/Stories.test.tsx` "leaves the arrows to an input, to a modifier and to the page outside" |
| `Enter`, `Space` | Stop or start the playback; the name of the button switches | AutoplayControl | `../../ui/src/stories/Stories.test.tsx` "stops and starts, is named by what a press does and reports autoplay-press" |
| `Tab` into the Root | Keyboard focus stops the playback; leaving does not restart it | Root | `../../ui/src/stories/Stories.test.tsx` "stops for keyboard focus with reason focus-in and does not restart on leaving" |

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Root | `role="group"` with the role description "stories", named by your `aria-label` or `aria-labelledby` | the group is said with its name |
| Progress | `aria-hidden="true"`, and no `progressbar` role | a reader is not interrupted by a value that changes many times a second |
| AutoplayControl | a `button` named "Pause" or "Play", with no `aria-pressed` | content that moves by itself can be stopped (WCAG 2.2.2) |
| MuteButton | a `button` named "Unmute" or "Mute" | sound can be turned off (WCAG 1.4.2) |
| Viewport | `aria-live="off"` while the items play and `polite` otherwise | a story you step to while stopped is read, and playback is silent |
| Item | `role="group"` named "Story 2 of 5", `hidden` while not current | each story says where it is, and only one is in the reading order |
| Previous, Next | buttons named "Previous story" and "Next story" | the zones work without a pointer |

- Render the `AutoplayControl`: holding the screen needs a pointer, so development warns when it is missing.
- It starts stopped under `prefers-reduced-motion: reduce`, also where a controlled `playing` stays `true`, and when a keyboard opens it inside a Dialog, since focus enters the Root. Cancel the `initial` change of `onPlayingChange` to play anyway.
- What the browser blocks is said even where a controlled prop does not follow: media it only plays without sound shows as muted, and media it does not play shows as stopped until someone starts it.
- The playback is also held while focus is inside the Viewport, in a hidden tab and while the Root is off the screen. A hold never starts something you stopped.
- Text over a picture needs a scrim of your own for 4.5:1 contrast, and a video with speech needs captions (`track`).
- Names come from `labels`, English by default; children do not name the buttons.

## Focus order

1. `AutoplayControl`, when you render it first.
2. `MuteButton`, then what can be focused in the current item.
3. `Previous` and `Next`.

Nothing moves focus when an item advances. When an arrow key hides the item that holds focus, focus moves to the Viewport.

## Or something else

| Component | Pick it when |
| --- | --- |
| [Carousel](carousel) | the reader scrolls or swipes, and every slide has the same interval |
| [Media Player](media-player) | there is one video or audio with a seek bar |
| [Lightbox](lightbox) | the pictures are zoomed and panned |

## Examples

| Example | How |
| --- | --- |
| `hero` | Three stories in a 9:16 box, the last one longer and with a link above the zones; the chrome hides while a press is held. |
| `video` | A muted video with captions that sets its own time, a timed story after it and a `MuteButton`. |
| `dialog` | A tray of two people; a press opens their stories in a Dialog, starting at the first unseen one, and the end goes on to the next person. |
| `controlled` | `value` and `playing` held by the app, with buttons outside the Root. |

## Animation

The one thing that moves is the fill of the current segment. The component writes `--stories-progress`, from 0 to 1, on that segment only and once a frame, so no framework renders for it; the server does not write it, so give it a fallback. A segment before the current one has `data-complete`.

```css
.Segment::after {
  transform: scaleX(var(--stories-progress, 0));
  transform-origin: left;
}
.Segment[data-complete]::after {
  transform: scaleX(1);
}
```

`data-held` is set once a press has lasted long enough to be a hold, to hide the chrome; `data-paused` while anything holds the playback, and `data-loading` while the current item is not ready.
