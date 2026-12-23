# VoiceRecorder

## Intro

Records one voice message, shows it while it is recorded, and lets the reader hear it before it is sent. `Root` holds the recording, `value` or `defaultValue` (as a web component, a `value` property set before it connects is the default), a `{ file, duration, peaks }`, and calls `onValueChange` when one is made or discarded; `Trigger` starts and stops, `Pause` pauses and resumes, `Cancel` discards, `Time` shows the time recorded or left, `Waveform` draws the levels, `Audio` is the recording to play, `Error` says what went wrong and `Status` announces what happened. Place one `Status` in the Root: without it a screen reader is not told when a recording stops, is discarded or reaches its limit.

The platform alone is often enough. Where attaching a sound file is all you need, `<input type="file" accept="audio/*" capture>` opens the device's own recorder on a phone and a file picker elsewhere, and `<audio controls>` plays the result, with no script. Use this component when the recording is made in the page: with a live waveform, pause, a time limit, a review before sending and the same behaviour in every browser.

It records and reviews. It does not send, upload, transcribe or convert. The browser chooses the format unless `mimeType` lists one, so `value.file.type` differs between browsers. Recording needs a secure context, and inside a cross-origin frame the frame needs `allow="microphone"`. The microphone is asked for on the first press, and released when recording stops, is discarded, fails, or the component or the page goes away.

`mode="hold"` records while the Trigger is held: a release after half a second stops, a sooner one leaves recording on, and a slide up does the same, while a slide toward the inline start discards on release. Every one of these has a button that needs no gesture. `maxDuration` stops and keeps the recording, with one announcement `warningTime` seconds before; `minDuration` drops a slip.

To play and seek the recording, compose it with [Media Player](media-player): render its `Media` as `Audio` and pass `value.duration` as the player's `duration` (`fallbackDuration` in Angular), because a recorded file often reports none. With a `name`, a hidden file input sends the recording with its form, which needs `multipart/form-data`; `required` makes an empty recorder invalid, and so is one that is still recording. Inside a [Prompt Input](prompt-input) the recording is one of the message's `files`.



## Pattern

A toggle button that records (APG Button), a timer, and a group that names them

## Keyboard

| Keys             | Does                                                             | Part    | Test                                                                                                                              |
| ---------------- | ---------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | Starts recording, or stops it                                    | Trigger | `../../ui/src/voice-recorder/VoiceRecorder.test.tsx` "records between two presses and gives the file, its duration and its peaks" |
| `Enter`, `Space` | With `mode="hold"`, records while held                           | Trigger | `../../ui/src/voice-recorder/VoiceRecorder.test.tsx` "records while $name is held, its repeats ignored"                           |
| `Enter`          | With `mode="hold"`, a short press leaves recording on            | Trigger | `../../ui/src/voice-recorder/VoiceRecorder.test.tsx` "latches a short key press"                                                  |
| `Escape`         | Stops and keeps the recording, and keeps a Dialog around it open | Root    | `../../ui/src/voice-recorder/VoiceRecorder.test.tsx` "stops and keeps the take, and leaves a Dialog around it open"               |
| `Escape`         | While the permission is asked for, gives up                      | Root    | `../../ui/src/voice-recorder/VoiceRecorder.test.tsx` "gives up a permission request"                                              |
| `Escape`         | Otherwise, is left to what is around the recorder                | Root    | `../../ui/src/voice-recorder/VoiceRecorder.test.tsx` "closes the Dialog when nothing records"                                     |

`Pause` and `Cancel` are buttons, activated with `Enter` or `Space`. There is no global shortcut. The keys of the player belong to Media Player.

## Accessibility

| Part     | Sets                                                                                   | So that                                                                     |
| -------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Root     | `role="group"`, named "Voice message" or by the Field's label                          | the buttons have a context                                                  |
| Trigger  | a `button` named "Record voice message", with `aria-pressed` while recording or paused | its name never changes, and its state says whether it records               |
| Pause    | a `button` named "Pause recording", or "Resume recording" while paused                 | the name says what a press does                                             |
| Cancel   | a `button` named "Discard recording"                                                   | a recording can be thrown away without a gesture                            |
| Time     | `role="timer"`, a hidden spoken form and `aria-hidden` digits                          | it can be read when wanted, and is never announced by itself                |
| Waveform | `aria-hidden="true"` on the `svg`, filled with `currentColor`                          | it follows the theme and forced colors, and is not read                     |
| Error    | `role="alert"`, only while there is an error                                           | a refused permission or a lost device is announced                          |
| Status   | a polite, visually hidden live region                                                  | a pause, a stop, a discard and the limit are announced without moving focus |

- A button that can do nothing is `aria-disabled` and stays focusable, so focus is not lost when recording ends.
- "Recording" is announced only when focus is not on the Trigger, whose pressed state already says it, so that less is spoken into the microphone. `labels` gives every text, and an empty announcement is not made.
- Starting is never done by holding alone: a click without a pointer or a key, as a screen reader sends, toggles in both modes.
- A recording is prerecorded audio for whoever receives it: offer a transcript where the message has to be understood without hearing it.
- Under `prefers-reduced-motion: reduce` the waveform does not scroll: its bars show one level in four steps.
- Not tested by hand: VoiceOver, NVDA, JAWS and TalkBack, iPhone Safari and Android Chrome (first permission, first hold, an incoming call, the page in the background), and whether a screen reader's own announcements are recorded through speakers.
- Server rendering: the server writes the idle group, the named buttons, a flat waveform and the file input, and no `Audio`. Whether the browser can record is known only in the browser.

## Focus order

1. `Trigger`, `Pause` and `Cancel` are Tab stops in their order in the page, then the player's controls. Nothing takes focus on mount.
2. Focus stays on the Trigger through start and stop.
3. After Cancel, and when the focused Pause or Cancel can do nothing any more, focus moves to the Trigger.
4. A press on the Field's label focuses the Trigger.

## Or something else

| Component                    | Pick it when                                                             |
| ---------------------------- | ------------------------------------------------------------------------ |
| [File Upload](file-upload)   | the sound already exists as a file, or the device's own recorder will do |
| [Media Player](media-player) | a received message is only played                                        |
| [Prompt Input](prompt-input) | a message is typed, with the recorder inside it as an option             |

## Examples

| Example        | How                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `hero`         | Record, pause and discard with a live waveform and clock, then play and seek the recording in a Media Player. |
| `hold`         | `mode="hold"` with a two-minute limit, the time left, and hints that follow the slide to discard or to lock.  |
| `form`         | A `required` recorder in a Form; Send shows the name, size and type of the posted file, Reset discards.       |
| `prompt-input` | A recorder inside a composer: the recording is sent as one of the message's files.                            |

## Animation

VoiceRecorder has nothing to animate. The bars are redrawn while recording, `--voice-recorder-level` (0 to 1) can drive a pulse, `--voice-recorder-cancel-progress` and `--voice-recorder-lock-progress` (0 to 1) a slide, and `data-status`, `data-holding`, `data-cancel-armed`, `data-muted` and `data-error` let CSS style each state.
