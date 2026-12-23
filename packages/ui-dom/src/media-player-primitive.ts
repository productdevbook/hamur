import {
  getMediaPlayerBufferedPercent,
  getMediaPlayerButtonName,
  getMediaPlayerErrorLabel,
  getMediaPlayerLabels,
  getMediaPlayerSeekButtonName,
  getMediaPlayerTimeParts,
  isMediaPlayerButtonNamed,
} from '@hamur/ui-core'
import type {
  MediaPlayerActions,
  MediaPlayerChangeEventDetails,
  MediaPlayerError,
  MediaPlayerLabels,
  MediaPlayerRootState,
  MediaPlayerTextTrack,
  MediaPlayerTimeType,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import {
  MediaPlayerController,
  getMediaPlayerButtonAvailability,
  getMediaPlayerRootState,
} from './media-player'
import type {
  MediaPlayerButtonKind,
  MediaPlayerControllerParams,
  MediaPlayerSnapshot,
} from './media-player'
import type { PartTree } from '@hamur/ui-core/primitive/index'

type Report<Value> = (value: Value, eventDetails: MediaPlayerChangeEventDetails) => void
const mediaPlayerOptions = /* @__PURE__ */ defineOptions({
  volume: /* @__PURE__ */ opt.number({ model: true, doc: 'The volume, from 0 to 1.' }),
  defaultVolume: /* @__PURE__ */ opt.number({ doc: 'The volume written once on mount.' }),
  onVolumeChange: /* @__PURE__ */ opt.callback<Report<number>>({
    doc: 'Event handler called when the volume changes.',
  }),
  muted: /* @__PURE__ */ opt.value<boolean>({ model: true, doc: 'Whether the media is muted.' }),
  defaultMuted: /* @__PURE__ */ opt.value<boolean>({ doc: 'Whether the media starts muted.' }),
  onMutedChange: /* @__PURE__ */ opt.callback<Report<boolean>>({
    doc: 'Event handler called when the media is muted or unmuted.',
  }),
  playbackRate: /* @__PURE__ */ opt.number({ model: true, doc: 'The playback rate.' }),
  defaultPlaybackRate: /* @__PURE__ */ opt.number({ doc: 'The playback rate written on mount.' }),
  onPlaybackRateChange: /* @__PURE__ */ opt.callback<Report<number>>({
    doc: 'Event handler called when the playback rate changes.',
  }),
  textTrack: /* @__PURE__ */ opt.value<string | null>({
    model: true,
    doc: 'The id of the shown caption or subtitle track; `null` for none.',
  }),
  defaultTextTrack: /* @__PURE__ */ opt.value<string | null>({
    doc: 'The track shown once the tracks are known.',
  }),
  onTextTrackChange: /* @__PURE__ */ opt.callback<Report<string | null>>({
    doc: 'Event handler called when the shown track changes.',
  }),
  onTextTracksChange: /* @__PURE__ */ opt.callback<Report<readonly MediaPlayerTextTrack[]>>({
    doc: 'Event handler called when the list of caption and subtitle tracks changes.',
  }),
  onPlayingChange: /* @__PURE__ */ opt.callback<Report<boolean>>({
    doc: 'Event handler called when playback starts or stops.',
  }),
  onCurrentTimeChange: /* @__PURE__ */ opt.callback<Report<number>>({
    doc: 'Event handler called when the current time changes.',
  }),
  onFullscreenChange: /* @__PURE__ */ opt.callback<Report<boolean>>({
    doc: 'Event handler called when the Root enters or leaves fullscreen.',
  }),
  onPictureInPictureChange: /* @__PURE__ */ opt.callback<Report<boolean>>({
    doc: 'Event handler called when the media enters or leaves picture-in-picture.',
  }),
  onDurationChange: /* @__PURE__ */ opt.callback<Report<number>>({
    doc: 'Event handler called when the duration changes.',
  }),
  onPlayError: /* @__PURE__ */ opt.callback<
    (error: unknown, eventDetails: MediaPlayerChangeEventDetails) => void
  >({ doc: 'Event handler called when `play()` is rejected.' }),
  onError: /* @__PURE__ */ opt.callback<Report<MediaPlayerError>>({
    doc: 'Event handler called when the media fails to load or play.',
  }),
  duration: /* @__PURE__ */ opt.number({
    doc: 'The duration in seconds of a media that does not report one, such as a recorded file, which\ncannot be sought without it.',
  }),
  defaultCurrentTime: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The time, in seconds, the media starts at once its metadata loads.',
  }),
  seekStep: /* @__PURE__ */ opt.number({
    default: 5,
    doc: 'The seconds the arrow keys seek by.',
  }),
  volumeStep: /* @__PURE__ */ opt.number({
    default: 0.05,
    doc: 'The volume the arrow keys change by.',
  }),
  keyboardShortcuts: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the keyboard shortcuts work while focus is within the Root.',
  }),
  idleTimeout: /* @__PURE__ */ opt.number({
    default: 2000,
    doc: 'The milliseconds without activity after which the Root is idle while playing.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc: "The locale of the times and percentages. Defaults to the user's runtime locale.",
  }),
  labels: /* @__PURE__ */ opt.value<Partial<MediaPlayerLabels>>({
    doc: 'The texts, in English by default.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: MediaPlayerActions | null }>({
    doc: 'A ref to imperative actions.',
  }),
  /** The direction of the Root's subtree: `dir="rtl"` on the Root when true. */
  rtl: /* @__PURE__ */ opt.boolean({ internal: true }),
})

export type MediaPlayerOptions = ResolvedOptions<typeof mediaPlayerOptions>

export interface MediaPlayerView {
  /** The controller's snapshot once the Root is bound; `null` before (`getMediaPlayerSnapshot`). */
  readonly snapshot: MediaPlayerSnapshot | null
  /** Set by the `client` stage: the runtime locale applies from here on. */
  readonly hydrated: boolean
}

const labelsCache = new WeakMap<object, MediaPlayerLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getMediaPlayerLabels(undefined)

/** The texts, the defaults merged in once per `labels` object. */
export function getMediaPlayerOptionLabels(labels: Partial<MediaPlayerLabels> | undefined) {
  if (!labels) return DEFAULT_LABELS
  let merged = labelsCache.get(labels)
  if (!merged) labelsCache.set(labels, (merged = getMediaPlayerLabels(labels)))
  return merged
}

/** The locale the parts format with: `en-US` until hydration, as the server renders. */
export const getMediaPlayerLocale = (state: MediaPlayerView, options: MediaPlayerOptions) =>
  options.locale ?? (state.hydrated ? undefined : 'en-US')

function paramsOf(
  state: MediaPlayerView,
  options: MediaPlayerOptions,
): MediaPlayerControllerParams {
  return {
    volume: options.volume,
    defaultVolume: options.defaultVolume,
    onVolumeChange: options.onVolumeChange,
    muted: options.muted,
    defaultMuted: options.defaultMuted,
    onMutedChange: options.onMutedChange,
    playbackRate: options.playbackRate,
    defaultPlaybackRate: options.defaultPlaybackRate,
    onPlaybackRateChange: options.onPlaybackRateChange,
    textTrack: options.textTrack,
    defaultTextTrack: options.defaultTextTrack,
    onTextTrackChange: options.onTextTrackChange,
    onTextTracksChange: options.onTextTracksChange,
    onPlayingChange: options.onPlayingChange,
    onCurrentTimeChange: options.onCurrentTimeChange,
    onFullscreenChange: options.onFullscreenChange,
    onPictureInPictureChange: options.onPictureInPictureChange,
    onDurationChange: options.onDurationChange,
    onPlayError: options.onPlayError,
    onError: options.onError,
    duration: options.duration,
    defaultCurrentTime: options.defaultCurrentTime,
    seekStep: options.seekStep,
    volumeStep: options.volumeStep,
    keyboardShortcuts: options.keyboardShortcuts,
    idleTimeout: options.idleTimeout,
    disabled: options.disabled,
    locale: getMediaPlayerLocale(state, options),
    labels: getMediaPlayerOptionLabels(options.labels),
  }
}

const unbound = new Map<string, MediaPlayerSnapshot>()

/**
 * The snapshot the parts render: the controller's once the Root is bound, else the one the
 * settings give before the element is read (the server's and the hydration's), the same object
 * for the same settings.
 */
export function getMediaPlayerSnapshot(
  state: MediaPlayerView,
  options: MediaPlayerOptions,
): MediaPlayerSnapshot {
  if (state.snapshot) return state.snapshot
  const key = JSON.stringify([
    options.volume,
    options.defaultVolume,
    options.muted,
    options.defaultMuted,
    options.playbackRate,
    options.defaultPlaybackRate,
    options.duration,
    options.defaultCurrentTime,
  ])
  let snapshot = unbound.get(key)
  if (!snapshot) {
    const params = paramsOf(state, options)
    snapshot = new MediaPlayerController(() => params).getSnapshot()
    if (unbound.size > 64) unbound.clear()
    unbound.set(key, snapshot)
  }
  return snapshot
}

const snap = getMediaPlayerSnapshot

export interface MediaPlayerApi {
  readonly controller: MediaPlayerController
  /** The Root's element: the controller mounts and `actionsRef` is set; returns the dispose. */
  attachRoot(element: Element): () => void
  /** After every commit of the Root: the controlled settings, then, a microtask later, the development checks once. */
  sync(): void
}

const controllers = new WeakMap<object, MediaPlayerController>()

function controllerOf(context: Context<any, any>) {
  let controller = controllers.get(context.instance)
  if (!controller) {
    const instance = context.instance as AnyInstance
    controller = new MediaPlayerController(() =>
      paramsOf(
        instance.state as unknown as MediaPlayerView,
        instance.options as MediaPlayerOptions,
      ),
    )
    controllers.set(context.instance, controller)
  }
  return controller
}

function createApi(context: Context<any, any>): MediaPlayerApi {
  const controller = controllerOf(context)
  context.own(() => controller.dispose())
  return {
    controller,
    attachRoot(element) {
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.mount(element as HTMLElement)
      context.set('snapshot', controller.getSnapshot())
      let actionsRef = (context.options as MediaPlayerOptions).actionsRef
      if (actionsRef) actionsRef.current = controller.actions
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options
          .actionsRef as MediaPlayerOptions['actionsRef']
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = controller.actions
      })
      return () => {
        stopRef()
        stop()
        controller.dispose()
        if (actionsRef) actionsRef.current = null
      }
    },
    sync() {
      controller.sync()
      // A renderer that hydrates binds its parts after the Root's commit (Solid): the check counts the Media a microtask later.
      if (process.env.NODE_ENV !== 'production') queueMicrotask(() => controller.check())
    },
  }
}

/** `MediaPlayer.Root.State`. */
export const getMediaPlayerRootPartState = (
  state: MediaPlayerView,
  options: MediaPlayerOptions,
): MediaPlayerRootState => getMediaPlayerRootState(snap(state, options), options.disabled)

const flag = (value: unknown) => (value ? '' : undefined)
const rootFlag =
  (key: keyof MediaPlayerRootState) => (state: MediaPlayerView, options: MediaPlayerOptions) =>
    flag(getMediaPlayerRootPartState(state, options)[key])

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

type ButtonSlot =
  | 'playButton'
  | 'seekButton'
  | 'muteButton'
  | 'captionsButton'
  | 'pictureInPictureButton'
  | 'fullscreenButton'

const BUTTONS: Record<ButtonSlot, { kind: MediaPlayerButtonKind }> = {
  playButton: { kind: 'play' },
  seekButton: { kind: 'seek' },
  muteButton: { kind: 'mute' },
  captionsButton: { kind: 'captions' },
  pictureInPictureButton: { kind: 'pictureInPicture' },
  fullscreenButton: { kind: 'fullscreen' },
}

interface ButtonProps {
  nativeButton: boolean
  focusableWhenDisabled: boolean
  amount?: number
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
}

const availability = (
  kind: MediaPlayerButtonKind,
  state: MediaPlayerView,
  options: MediaPlayerOptions,
) => getMediaPlayerButtonAvailability(kind, snap(state, options), options.disabled)

/** A button's state besides `disabled` and `unavailable`. */
function buttonOwnState(kind: MediaPlayerButtonKind, snapshot: MediaPlayerSnapshot) {
  switch (kind) {
    case 'play':
      return { playing: !snapshot.paused, paused: snapshot.paused, ended: snapshot.ended }
    case 'mute':
      return { muted: snapshot.muted }
    case 'captions':
      return { showing: snapshot.textTrack != null }
    case 'fullscreen':
      return { fullscreen: snapshot.fullscreen }
    case 'pictureInPicture':
      return { pictureInPicture: snapshot.pictureInPicture }
    default:
      return {}
  }
}

/** The name a button has when neither its text nor a name prop gives one (row 19). */
function buttonName(
  kind: MediaPlayerButtonKind,
  state: MediaPlayerView,
  options: MediaPlayerOptions,
  amount: number,
) {
  const snapshot = snap(state, options)
  const labels = getMediaPlayerOptionLabels(options.labels)
  switch (kind) {
    case 'seek':
      return getMediaPlayerSeekButtonName(amount, labels, getMediaPlayerLocale(state, options))
    case 'play':
      return getMediaPlayerButtonName('play', !snapshot.paused, labels)
    case 'mute':
      return getMediaPlayerButtonName('mute', snapshot.muted, labels)
    case 'captions':
      return getMediaPlayerButtonName('captions', snapshot.textTrack != null, labels)
    case 'fullscreen':
      return getMediaPlayerButtonName('fullscreen', snapshot.fullscreen, labels)
    default:
      return getMediaPlayerButtonName('pictureInPicture', snapshot.pictureInPicture, labels)
  }
}

const nativeOf = (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true
const focusableOf = (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
  props.focusableWhenDisabled ?? true

const buttonUses = (Object.keys(BUTTONS) as ButtonSlot[]).map((slot) =>
  /* @__PURE__ */ pressable({
    slot,
    disabled: (state: MediaPlayerView, options: MediaPlayerOptions) =>
      availability(BUTTONS[slot].kind, state, options).disabled,
    native: nativeOf,
    focusableWhenDisabled: focusableOf,
  }),
)

const OWN_KEYS: Record<MediaPlayerButtonKind, readonly string[]> = {
  play: ['playing', 'paused', 'ended'],
  seek: [],
  mute: ['muted'],
  captions: ['showing'],
  fullscreen: ['fullscreen'],
  pictureInPicture: ['pictureInPicture'],
}

const OWN_ATTRS: Record<string, string> = {
  playing: 'data-playing',
  paused: 'data-paused',
  ended: 'data-ended',
  muted: 'data-muted',
  showing: 'data-showing',
  fullscreen: 'data-fullscreen',
  pictureInPicture: 'data-picture-in-picture',
}

function buttonSlot(slot: ButtonSlot) {
  const { kind } = BUTTONS[slot]
  const own: Record<string, (state: MediaPlayerView, options: MediaPlayerOptions) => unknown> = {}
  for (const key of OWN_KEYS[kind]) {
    own[OWN_ATTRS[key]] = (state, options) =>
      flag((buttonOwnState(kind, snap(state, options)) as Record<string, boolean>)[key])
  }
  return {
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
      }),
      focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the button stays focusable while disabled.',
      }),
      ...(kind === 'seek'
        ? {
            amount: /* @__PURE__ */ opt.number({
              default: 10,
              doc: 'The seconds a press seeks by: negative back, positive forward.',
            }),
          }
        : {}),
      'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      /** The text of the children outside `aria-hidden` elements, which names the button. */
      text: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      'aria-label': (state: MediaPlayerView, options: MediaPlayerOptions, props: ButtonProps) => {
        if (props['aria-label'] !== undefined) return props['aria-label']
        const named = isMediaPlayerButtonNamed({
          label: props['aria-label'],
          labelledBy: props['aria-labelledby'],
          text: props.text ?? '',
        })
        return named ? undefined : buttonName(kind, state, options, props.amount ?? 10)
      },
      'aria-labelledby': (_: MediaPlayerView, __: MediaPlayerOptions, props: ButtonProps) =>
        props['aria-labelledby'],
      // Enabled, a focusable button writes no `aria-disabled` (not `"false"`).
      'aria-disabled': (state: MediaPlayerView, options: MediaPlayerOptions, props: ButtonProps) =>
        availability(kind, state, options).disabled &&
        (props.focusableWhenDisabled || !props.nativeButton)
          ? 'true'
          : undefined,
      ...own,
      'data-disabled': (state: MediaPlayerView, options: MediaPlayerOptions) =>
        flag(availability(kind, state, options).disabled),
      'data-unavailable': (state: MediaPlayerView, options: MediaPlayerOptions) =>
        flag(availability(kind, state, options).unavailable),
    },
    press: (
      context: {
        api: MediaPlayerApi
        state: MediaPlayerView
        options: MediaPlayerOptions
        props: ButtonProps
      },
      event: Event,
    ) => {
      if (availability(kind, context.state, context.options).disabled) return
      context.api.controller.press(kind, event, context.props.amount ?? 10)
    },
    state: (state: MediaPlayerView, options: MediaPlayerOptions) => ({
      ...buttonOwnState(kind, snap(state, options)),
      ...availability(kind, state, options),
    }),
  }
}

/** The Time's texts: the hidden long form, the drawn text and the `datetime`. */
export const getMediaPlayerTimeText = (
  state: MediaPlayerView,
  options: MediaPlayerOptions,
  type: MediaPlayerTimeType = 'current',
) => {
  const snapshot = snap(state, options)
  return getMediaPlayerTimeParts({
    type,
    currentTime: snapshot.currentTime,
    duration: snapshot.duration,
    labels: getMediaPlayerOptionLabels(options.labels),
    locale: getMediaPlayerLocale(state, options),
  })
}

/** The Error's default text: the English sentence of its code, or `labels`'. */
export const getMediaPlayerErrorText = (state: MediaPlayerView, options: MediaPlayerOptions) => {
  const { error } = snap(state, options)
  return error ? getMediaPlayerErrorLabel(error, getMediaPlayerOptionLabels(options.labels)) : null
}

/**
 * Media Player as a primitive (01 · The primitive, decision 64): a root holding the
 * `MediaPlayerController`, one per instance, mounted when the Root is bound and mirrored into
 * `snapshot`; the Media whose bind registers the element, so the media events are the
 * controller's listeners on it; the Controls, which hold idle off under the pointer; six buttons
 * (`pressable`) acting on the media; the Time with its hidden long form and drawn text; the Seek's
 * buffered bar; the Error; and the `status` region the renderer renders as the Root's last child.
 * Seek and Volume are Slider's primitive with their values from `getMediaPlayerSnapshot`.
 */
export const mediaPlayerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'media-player',
  options: mediaPlayerOptions,
  uses: buttonUses,
  state: () => ({
    snapshot: null as MediaPlayerSnapshot | null,
    hydrated: false,
  }),
  client: () => ({ hydrated: true }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        'aria-label': (_, options, props) =>
          props['aria-label'] != null || props['aria-labelledby'] != null
            ? props['aria-label']
            : getMediaPlayerOptionLabels(options.labels).player,
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        tabindex: '-1',
        dir: (_, options) => (options.rtl ? 'rtl' : undefined),
        'data-playing': rootFlag('playing'),
        'data-paused': rootFlag('paused'),
        'data-ended': rootFlag('ended'),
        'data-loading': rootFlag('loading'),
        'data-waiting': rootFlag('waiting'),
        'data-seeking': rootFlag('seeking'),
        'data-error': rootFlag('error'),
        'data-muted': rootFlag('muted'),
        'data-fullscreen': rootFlag('fullscreen'),
        'data-picture-in-picture': rootFlag('pictureInPicture'),
        'data-captions': (state, options) =>
          flag(getMediaPlayerRootPartState(state, options).textTrack != null),
        'data-idle': rootFlag('idle'),
        'data-live': rootFlag('live'),
        'data-disabled': rootFlag('disabled'),
      },
      on: {
        keydown: (event, { api }) => api.controller.handleKeyDown(event),
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: getMediaPlayerRootPartState,
    }),
    media: slot({
      bind: (el, part) => part.api.controller.registerMedia(el as HTMLMediaElement),
    }),
    controls: slot({
      attrs: { 'data-idle': rootFlag('idle') },
      bind: (el, part) => part.api.controller.registerControls(el as HTMLElement),
      state: (state, options) => ({ idle: getMediaPlayerRootPartState(state, options).idle }),
    }),
    playButton: slot(buttonSlot('playButton') as never),
    seekButton: slot(buttonSlot('seekButton') as never),
    muteButton: slot(buttonSlot('muteButton') as never),
    captionsButton: slot(buttonSlot('captionsButton') as never),
    pictureInPictureButton: slot(buttonSlot('pictureInPictureButton') as never),
    fullscreenButton: slot(buttonSlot('fullscreenButton') as never),
    seekBuffered: slot({
      props: {
        /** The orientation of the Seek it is placed within. */
        orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
          default: 'horizontal',
          internal: true,
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        style: (state, options, props) => {
          const snapshot = snap(state, options)
          const percent = getMediaPlayerBufferedPercent(
            snapshot.buffered,
            snapshot.currentTime,
            snapshot.duration,
          )
          return `${props.orientation === 'vertical' ? 'height' : 'width'}:${percent};--media-buffered:${percent}`
        },
      },
      state: () => ({}),
    }),
    time: slot({
      props: {
        type: /* @__PURE__ */ opt.enum(['current', 'duration', 'remaining'] as const, {
          default: 'current',
          doc: 'Which time to show: the current time, the duration, or the time remaining.',
        }),
      },
      attrs: {
        datetime: (state, options, props) =>
          getMediaPlayerTimeText(state, options, props.type).dateTime,
        'data-type': (_, __, props) => props.type,
        'data-unknown': (state, options, props) =>
          flag(getMediaPlayerTimeText(state, options, props.type).unknown),
      },
      state: (state, options, props) => ({
        type: props.type,
        unknown: getMediaPlayerTimeText(state, options, props.type).unknown,
      }),
    }),
    timeSpoken: slot({ attrs: { style: statusStyle } }),
    timeDrawn: slot({ attrs: { 'aria-hidden': 'true' } }),
    error: slot({
      present: (state, options) => snap(state, options).error != null,
      attrs: {
        role: 'alert',
        'data-error': (state, options) => snap(state, options).error ?? undefined,
      },
      state: (state, options) => ({ error: snap(state, options).error }),
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: statusStyle,
      },
      bind: (el, part) => {
        part.api.controller.setStatusElement(el as HTMLElement)
        return () => part.api.controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const mediaPlayerTags = {
  root: 'div',
  media: 'video',
  controls: 'div',
  playButton: 'button',
  seekButton: 'button',
  muteButton: 'button',
  captionsButton: 'button',
  pictureInPictureButton: 'button',
  fullscreenButton: 'button',
  seekBuffered: 'div',
  time: 'time',
  timeSpoken: 'span',
  timeDrawn: 'span',
  error: 'div',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const mediaPlayerSamples = {
  defaultVolume: [undefined, 0.5],
  defaultCurrentTime: [0, 90],
}

export const mediaPlayerTree: PartTree = {
  component: 'MediaPlayer',
  root: {
    part: 'Root',
    bind: { 'aria-label': { when: 'named', value: 'Trailer' } },
    options: true,
    children: [
      { part: 'Media' },
      {
        part: 'Controls',
        children: [
          { part: 'PlayButton' },
          { part: 'SeekButton', props: { amount: -10 } },
          { part: 'SeekButton', children: ['Forward'] },
          {
            part: 'Seek',
            children: [
              {
                part: 'SeekControl',
                children: [
                  {
                    part: 'SeekTrack',
                    children: [
                      { part: 'SeekBuffered' },
                      { part: 'SeekIndicator' },
                      { part: 'SeekThumb' },
                    ],
                  },
                ],
              },
            ],
          },
          { part: 'Time' },
          { part: 'Time', props: { type: 'duration' } },
          { part: 'MuteButton' },
          {
            part: 'Volume',
            children: [
              {
                part: 'VolumeControl',
                children: [
                  {
                    part: 'VolumeTrack',
                    children: [{ part: 'VolumeIndicator' }, { part: 'VolumeThumb' }],
                  },
                ],
              },
            ],
          },
          { part: 'CaptionsButton' },
          { part: 'PictureInPictureButton' },
          { part: 'FullscreenButton' },
        ],
      },
      { part: 'Error' },
    ],
  },
}
