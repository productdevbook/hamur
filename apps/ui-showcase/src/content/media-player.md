# MediaPlayer

## Intro

Controls for an app's own `<video>` or `<audio>` element. `Media` renders that element exactly as written, with its `src`, `<source>` and `<track>` children, and the element stays the source of truth: the Root reads its state from the media events and never shows a value the element does not have, so the browser's media keys, other scripts and the system change it too.

`PlayButton`, `SeekButton` (by `amount` seconds, negative goes back), `MuteButton`, `CaptionsButton`, `PictureInPictureButton` and `FullscreenButton` are buttons whose names follow their state. `Seek` and `Volume` are sliders bound to the media, each with its own Control, Track, Indicator and Thumb (`SeekControl` to `SeekThumb`, `VolumeControl` to `VolumeThumb`); `SeekBuffered` draws what has loaded. `Time` shows the `current` time, the `duration` or the time `remaining`, and `Error` renders only while the media has an error. Each setting has a controlled prop and a change callback, such as `volume` and `onVolumeChange`,, called before the element is written; a change the element made itself is reported with the reason `media`. A control whose feature the browser lacks, such as picture-in-picture or a writable volume, carries `data-unavailable`.

## Pattern

Group with buttons and sliders

## Keyboard

| Keys                      | Does                                                     | Part        | Test                                                                                                         |
| ------------------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------ |
| `Space`, `k`              | Plays or pauses                                          | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `m`                       | Mutes or unmutes                                         | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `c`                       | Shows or hides the captions                              | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `f`                       | Enters or exits fullscreen                               | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `ArrowLeft`, `ArrowRight` | Seeks back or forward by `seekStep` (5 seconds)          | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `ArrowUp`, `ArrowDown`    | Turns the volume up or down by `volumeStep` (0.05)       | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `Home`, `End`             | Seeks to the start or the end                            | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| `0` to `9`                | Seeks to that tenth of the duration                      | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on "$key" on the Root and prevents it"       |
| Any of the above          | With focus on a control, acts the same                   | Root        | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "acts on a key with focus on a control"            |
| `Space`, `Enter`          | On a button, presses only that button                    | PlayButton  | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "presses only the button for Space on a button"    |
| Arrows, Page keys         | On the seek bar, 1 or 10 seconds; `Home`, `End` the ends | SeekThumb   | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "moves to $to with $key $init on the thumb"        |
| Arrows, Page keys         | On the volume slider, 0.05 or 0.1                        | VolumeThumb | `../behavior-tests/src/media-player/MediaPlayer.test.tsx` "moves by 0.05 with arrows and 0.1 with Page keys" |

Nothing is handled with `Control`, `Meta` or `Alt`, while composing, in a text field or a menu, or with `keyboardShortcuts` false.

## Accessibility

| Part                   | Sets                                                                                                            | So that                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Root                   | `role="group"` named "Media player" (`labels.player` or `aria-label`), `tabindex="-1"`                          | the controls are announced as one player, and the player is no extra Tab stop                                      |
| Root                   | a polite status region as its last child                                                                        | a shortcut says what it did ("Muted", "Captions on"); a press or a slider key does not repeat its own announcement |
| PlayButton             | a `button` named "Play" or "Pause", disabled (still focusable) without a source or after an error               | the name says what a press will do                                                                                 |
| MuteButton             | a `button` named "Mute" or "Unmute"                                                                             | the same for the sound                                                                                             |
| CaptionsButton         | a `button` named "Show captions" or "Hide captions", `data-unavailable` without a captions track                | the same for the captions                                                                                          |
| PictureInPictureButton | a `button` named "Enter picture-in-picture" or "Exit picture-in-picture"                                        | the same for the floating window                                                                                   |
| FullscreenButton       | a `button` named "Enter fullscreen" or "Exit fullscreen"                                                        | the same for fullscreen                                                                                            |
| SeekButton             | named "Back 10 seconds" or "Forward 10 seconds" from its `amount`                                               | the direction and the step are read                                                                                |
| SeekThumb              | a native `<input type="range">` named "Seek", its value text the long time ("1 minute, 5 seconds of 3 minutes") | the position is read as a time, not as a number of seconds                                                         |
| VolumeThumb            | a native `<input type="range">` named "Volume", its value text a percentage                                     | the level is read as a percentage                                                                                  |
| SeekBuffered           | `aria-hidden="true"`                                                                                            | the loaded range is not read                                                                                       |
| Time                   | a `<time>` with a visually hidden long form and `aria-hidden` digits                                            | "1:05" is read as "1 minute, 5 seconds"                                                                            |
| Error                  | `role="alert"`, rendered only while there is an error                                                           | the error is announced when it happens                                                                             |

- Captions (WCAG 1.2.2): give each `<track>` an `id`, `kind`, `srclang` and `label`; for a video whose information is only in the picture, provide a described version (1.2.5).
- Audio control (WCAG 1.4.2): do not autoplay with sound.
- Idle (WCAG 2.2.1): while playing, the Root and the Controls get `data-idle` after `idleTimeout`; hide idle controls with `opacity`, never `display` or `visibility`, so a focused control stays reachable. A control with focus keeps the player from going idle.
- Targets (WCAG 2.5.8): give each button at least 24 by 24 pixels.
- Keys (WCAG 2.1.4): the shortcuts act only while focus is inside the player; list them where people can find them.
- Set the `playsinline` attribute for inline playback on iPhone, and render a popup opened from the player with `container` in the Root so it shows in fullscreen.
- Screen readers: how VoiceOver, NVDA and JAWS read the player has not been tested by hand.

## Focus order

1. The Root is not a Tab stop; each control is one, in DOM order. The Controls are not a toolbar, because the two sliders use the arrow keys themselves.
2. A press on the video or on the Controls' background focuses the Root when focus is outside the player, so the keys work after a click.
3. A control the media disables (PlayButton after an error) keeps focus.

## Or something else

| Component            | Pick it when                                                  |
| -------------------- | ------------------------------------------------------------- |
| [Slider](slider)     | a range on its own sets a value that is not a media element's |
| [Progress](progress) | a task's progress is shown and cannot be moved                |
| [Marquee](marquee)   | content scrolls in a loop, with one control that stops it     |

## Examples

| Example | How                                                                                                                                                                                    |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | A 12-second test pattern with English captions: the seek bar with its buffered range, Play, Back and Forward 10, the times, Mute, Volume, Captions, Picture-in-picture and Fullscreen. |
| `audio` | `render` puts an `<audio>` element in place of the video: the seek bar, Play, the times, Mute and Volume, with no picture.                                                             |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Controls {
    transition: opacity 200ms;
  }
}

.Controls[data-idle] {
  opacity: 0;
}
```

Fade the idle Controls with `opacity` only: `display: none` or `visibility: hidden` would take a focused control out of reach. The Seek's Indicator follows `currentTime` on each `timeupdate`; do not transition its width, or it would lag behind a drag.
