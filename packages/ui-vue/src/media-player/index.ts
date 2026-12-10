import {
  createTextVNode,
  defineComponent,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  watch,
} from 'vue'
import type { Component, InjectionKey, PropType, SetupContext, VNode } from 'vue'
import { getMediaPlayerSeekValueText, getMediaPlayerVolumeValueText } from '@hamur/ui-core'
import type {
  MediaPlayerActions,
  MediaPlayerButtonState,
  MediaPlayerChangeEventDetails,
  MediaPlayerChangeReason,
  MediaPlayerError as MediaPlayerErrorCode,
  MediaPlayerLabels,
  MediaPlayerRootState as CoreMediaPlayerRootState,
  MediaPlayerTextTrack,
  MediaPlayerTimeType,
} from '@hamur/ui-core'
import {
  getClipboardTriggerText,
  getMediaPlayerSeekValues,
  getMediaPlayerVolumeValues,
} from '@hamur/ui-dom'
import {
  getMediaPlayerErrorText,
  getMediaPlayerLocale,
  getMediaPlayerOptionLabels,
  getMediaPlayerSnapshot,
  getMediaPlayerTimeText,
  mediaPlayerPrimitive,
  mediaPlayerTags,
} from '@hamur/ui-dom/media-player-primitive'
import type {
  MediaPlayerApi,
  MediaPlayerOptions,
  MediaPlayerView,
} from '@hamur/ui-dom/media-player-primitive'
import { useDirection } from '../direction-provider'
import { hideLabelling, labelledLife, readLabelling } from '../labelledLife'
import { withProps } from '../listbox/lives'
import { createParts, injectInstance, modelChange, useOption, withoutModels } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'
import {
  SliderControl,
  SliderIndicator,
  SliderRoot,
  SliderThumb,
  SliderTrack,
} from '../slider/base'
import type {
  SliderChangeEventDetails,
  SliderChangeEventReason,
  SliderCommitEventDetails,
  SliderRootState,
} from '../slider/base'
import type { RenderProp } from '../useRender'

export interface MediaPlayerRootState extends CoreMediaPlayerRootState {}
export type MediaPlayerRootChangeEventReason = MediaPlayerChangeReason
export type MediaPlayerRootChangeEventDetails = MediaPlayerChangeEventDetails
export type MediaPlayerRootActions = MediaPlayerActions
export type MediaPlayerRootLabels = MediaPlayerLabels
export type { MediaPlayerTextTrack }

export interface MediaPlayerMediaState {}
export interface MediaPlayerControlsState {
  /** Whether the player is playing without activity for `idleTimeout`. */
  idle: boolean
}
export interface MediaPlayerPlayButtonState extends MediaPlayerButtonState {
  /** Whether the media is playing. */
  playing: boolean
  /** Whether the media is paused. */
  paused: boolean
  /** Whether the media has ended. */
  ended: boolean
}
export interface MediaPlayerSeekButtonState extends MediaPlayerButtonState {}
export interface MediaPlayerMuteButtonState extends MediaPlayerButtonState {
  /** Whether the media is muted. */
  muted: boolean
}
export interface MediaPlayerCaptionsButtonState extends MediaPlayerButtonState {
  /** Whether a captions or subtitles track is shown. */
  showing: boolean
}
export interface MediaPlayerPictureInPictureButtonState extends MediaPlayerButtonState {
  /** Whether the video is in picture-in-picture. */
  pictureInPicture: boolean
}
export interface MediaPlayerFullscreenButtonState extends MediaPlayerButtonState {
  /** Whether the player is fullscreen. */
  fullscreen: boolean
}
export interface MediaPlayerSeekState extends SliderRootState {}
export interface MediaPlayerVolumeState extends SliderRootState {}
export interface MediaPlayerSeekBufferedState {}
export interface MediaPlayerTimeState {
  /** Which time is shown. */
  type: MediaPlayerTimeType
  /** Whether the duration is unknown, so the time cannot be drawn. */
  unknown: boolean
}
export interface MediaPlayerErrorState {
  /** The media error. */
  error: MediaPlayerErrorCode | null
}
export type MediaPlayerSeekChangeEventReason = SliderChangeEventReason
export type MediaPlayerSeekChangeEventDetails = SliderChangeEventDetails
export type MediaPlayerSeekCommitEventDetails = SliderCommitEventDetails

const BUTTON_ATTRIBUTES = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
  /** Present when the feature is not available for this media or browser. */
  unavailable: 'data-unavailable',
} as const

export const MediaPlayerRootDataAttributes = {
  /** Present while the media is playing. */
  playing: 'data-playing',
  /** Present while the media is paused. */
  paused: 'data-paused',
  /** Present once the media has ended. */
  ended: 'data-ended',
  /** Present while a source is set and its metadata is not loaded. */
  loading: 'data-loading',
  /** Present while playback waits for data. */
  waiting: 'data-waiting',
  /** Present while the media is seeking. */
  seeking: 'data-seeking',
  /** Present while there is a media error. */
  error: 'data-error',
  /** Present while the media is muted. */
  muted: 'data-muted',
  /** Present while the player is fullscreen. */
  fullscreen: 'data-fullscreen',
  /** Present while the video is in picture-in-picture. */
  pictureInPicture: 'data-picture-in-picture',
  /** Present while a captions or subtitles track is shown. */
  captions: 'data-captions',
  /** Present while the player is playing without activity for `idleTimeout`. */
  idle: 'data-idle',
  /** Present while the media is a live stream. */
  live: 'data-live',
  /** Present when the player is disabled. */
  disabled: 'data-disabled',
} as const
export const MediaPlayerControlsDataAttributes = {
  /** Present while the player is playing without activity for `idleTimeout`. */
  idle: 'data-idle',
} as const
export const MediaPlayerPlayButtonDataAttributes = {
  /** Present while the media is playing. */
  playing: 'data-playing',
  /** Present while the media is paused. */
  paused: 'data-paused',
  /** Present while the media has ended. */
  ended: 'data-ended',
  ...BUTTON_ATTRIBUTES,
} as const
export const MediaPlayerSeekButtonDataAttributes = BUTTON_ATTRIBUTES
export const MediaPlayerMuteButtonDataAttributes = {
  /** Present while the media is muted. */
  muted: 'data-muted',
  ...BUTTON_ATTRIBUTES,
} as const
export const MediaPlayerCaptionsButtonDataAttributes = {
  /** Present while a captions or subtitles track is shown. */
  showing: 'data-showing',
  ...BUTTON_ATTRIBUTES,
} as const
export const MediaPlayerPictureInPictureButtonDataAttributes = {
  /** Present while the video is in picture-in-picture. */
  pictureInPicture: 'data-picture-in-picture',
  ...BUTTON_ATTRIBUTES,
} as const
export const MediaPlayerFullscreenButtonDataAttributes = {
  /** Present while the player is fullscreen. */
  fullscreen: 'data-fullscreen',
  ...BUTTON_ATTRIBUTES,
} as const
export const MediaPlayerTimeDataAttributes = {
  /** Which time is shown. */
  type: 'data-type',
  /** Present while the duration is unknown. */
  unknown: 'data-unknown',
} as const
export const MediaPlayerErrorDataAttributes = {
  /** The media error: `'aborted' | 'network' | 'decode' | 'unsupported'`. */
  error: 'data-error',
} as const
export const MediaPlayerSeekBufferedCssVars = {
  /** How far the media is buffered from the current time, as a percent of the duration. */
  buffered: '--media-buffered',
} as const

const outsideMessage = (part: string) =>
  `Base UI: MediaPlayer.${part} is rendered outside MediaPlayer.Root. ` +
  'Its state and actions come from the Root, so it cannot render. ' +
  `Place MediaPlayer.${part} inside MediaPlayer.Root.`

const selectSnapshot = (state: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerSnapshot(state, options)
const selectLocale = (state: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerLocale(state, options)
const selectLabels = (_: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerOptionLabels(options.labels)
const selectDisabled = (_: MediaPlayerView, options: MediaPlayerOptions) => options.disabled

const SETTINGS = ['volume', 'muted', 'playbackRate', 'textTrack']

/** The status region is the Root's last child; the controller syncs after the Root's commits. */
const mediaPlayerRoot: RootCapability = {
  props: {},
  late: true,
  warnOutside: (part) => {
    throw new Error(outsideMessage(part))
  },
  before(props, attrs) {
    const direction = useDirection()
    const changes = Object.fromEntries(
      SETTINGS.map((key) => [
        `on${key.charAt(0).toUpperCase()}${key.slice(1)}Change`,
        modelChange(props, attrs, key),
      ]),
    )
    return () => ({ ...changes, rtl: direction.value === 'rtl' })
  },
  setup(instance, props, attrs) {
    const snapshot = useOption(instance, selectSnapshot)
    const sync = () => (instance.api as unknown as MediaPlayerApi).sync()
    onMounted(sync)
    watch(() => [...Object.values(props), snapshot.value], sync, { flush: 'post' })
    return {
      attrs: (rest) => hideLabelling(withoutModels(rest, SETTINGS)),
      props: (own) => readLabelling(own, attrs),
      after: () => [],
      end: (): VNode[] => [h(parts.Status)],
    }
  },
}

/** A button with text of its own takes no generated name: its text is read from the DOM once it renders. */
const buttonLife = (slot: string): PartLife => {
  const base = labelledLife({ slot })
  return (instance, props, attrs, element, expose) => {
    const made = base(instance, props, attrs, element, expose)!
    const rendered = shallowRef<string>()
    const read = () => {
      const target = element()
      const text = target ? getClipboardTriggerText(target) : undefined
      if (text !== undefined && text !== rendered.value) rendered.value = text
    }
    onMounted(read)
    onUpdated(read)
    return {
      ...made,
      props: new Proxy(made.props!, {
        get: (target, key) =>
          key === 'text' && rendered.value !== undefined ? rendered.value : target[key as string],
      }),
    }
  }
}

const SeekOrientationKey: InjectionKey<() => 'horizontal' | 'vertical'> = Symbol('MediaPlayerSeek')

const text = (content: string | null | undefined) => [createTextVNode(content ?? '')]

const timeLife: PartLife = (instance, props) => ({
  children: () => () => {
    const { spoken, drawn } = getMediaPlayerTimeText(
      instance.state as never,
      instance.options as never,
      props.type as never,
    )
    return [
      h(parts.TimeSpoken, null, () => text(spoken)),
      h(parts.TimeDrawn, null, () => text(drawn)),
    ]
  },
})

type MediaPlayerParts = Parts<typeof mediaPlayerPrimitive, typeof mediaPlayerTags>

const parts: MediaPlayerParts = createParts(
  mediaPlayerPrimitive,
  mediaPlayerTags,
  mediaPlayerRoot,
  {
    playButton: buttonLife('playButton'),
    seekButton: buttonLife('seekButton'),
    muteButton: buttonLife('muteButton'),
    captionsButton: buttonLife('captionsButton'),
    pictureInPictureButton: buttonLife('pictureInPictureButton'),
    fullscreenButton: buttonLife('fullscreenButton'),
    seekBuffered: (_instance, props) => {
      const orientation = inject(SeekOrientationKey, () => 'horizontal' as const)
      return { props: withProps(props, { orientation }) }
    },
    time: timeLife,
    error: (instance) => ({
      children: (slot) =>
        slot ??
        (() => text(getMediaPlayerErrorText(instance.state as never, instance.options as never))),
    }),
  },
)

/**
 * Groups all parts of the media player: the app's own media element and the controls bound to
 * it. Renders a `<div>` element, with the status region as its last child.
 */
export const MediaPlayerRoot: MediaPlayerParts['Root'] = parts.Root
export const MediaPlayerMedia: MediaPlayerParts['Media'] = parts.Media
export const MediaPlayerControls: MediaPlayerParts['Controls'] = parts.Controls
export const MediaPlayerPlayButton: MediaPlayerParts['PlayButton'] = parts.PlayButton
export const MediaPlayerSeekButton: MediaPlayerParts['SeekButton'] = parts.SeekButton
export const MediaPlayerMuteButton: MediaPlayerParts['MuteButton'] = parts.MuteButton
export const MediaPlayerCaptionsButton: MediaPlayerParts['CaptionsButton'] = parts.CaptionsButton
export const MediaPlayerPictureInPictureButton: MediaPlayerParts['PictureInPictureButton'] =
  parts.PictureInPictureButton
export const MediaPlayerFullscreenButton: MediaPlayerParts['FullscreenButton'] =
  parts.FullscreenButton
export const MediaPlayerSeekBuffered: MediaPlayerParts['SeekBuffered'] = parts.SeekBuffered
export const MediaPlayerTime: MediaPlayerParts['Time'] = parts.Time
export const MediaPlayerError: MediaPlayerParts['Error'] = parts.Error

/** What the Seek, Volume and their Thumbs read of the Root, each rendering again on its change. */
function useMediaPlayerView(part: string) {
  const instance = injectInstance(mediaPlayerPrimitive)
  if (!instance) throw new Error(outsideMessage(part))
  return {
    controller: () => (instance.api as unknown as MediaPlayerApi).controller,
    snapshot: useOption(instance, selectSnapshot),
    locale: useOption(instance, selectLocale),
    labels: useOption(instance, selectLabels),
    disabled: useOption(instance, selectDisabled),
  }
}
type PlayerView = ReturnType<typeof useMediaPlayerView>

/** The Slider props the media binds; declared so they are not passed on. */
const BOUND_SLIDER_PROPS = {
  value: null,
  defaultValue: null,
  min: null,
  max: null,
  minStepsBetweenValues: null,
  thumbCollisionBehavior: null,
  name: null,
  form: null,
  format: null,
} as const

type Orientation = 'horizontal' | 'vertical'

const sliderEmits = {
  valueChange: (_value: number, _details: SliderChangeEventDetails) => true,
  valueCommitted: (_value: number, _details: SliderCommitEventDetails) => true,
}

function useExposedSlider(expose: (exposed: Record<string, unknown>) => void) {
  const inner = shallowRef<{ $el?: unknown } | null>(null)
  expose({
    get $el() {
      return inner.value?.$el
    },
  })
  return (instance: any) => {
    inner.value = instance
  }
}

const renderProp = <State>() => [Object, Function] as PropType<RenderProp<State>>

interface SliderKind {
  part: 'Seek' | 'Volume'
  /** The Slider's range, its value and whether it is off, from the Root's snapshot. */
  values(view: PlayerView): { max: number; value: number; off: boolean; unavailable?: boolean }
  change(view: PlayerView, value: number, details: SliderChangeEventDetails): void
  commit?(view: PlayerView, value: number, details: SliderCommitEventDetails): void
}

const seekKind: SliderKind = {
  part: 'Seek',
  values(view) {
    const { available, max, value } = getMediaPlayerSeekValues(view.snapshot.value)
    return { max, value, off: !available }
  },
  change: (view, value, details) => view.controller().changeSeek(value, details.reason),
  commit: (view, value, details) => view.controller().commitSeek(value, details.reason),
}

const volumeKind: SliderKind = {
  part: 'Volume',
  values(view) {
    const { value, unavailable, off } = getMediaPlayerVolumeValues(view.snapshot.value)
    return { max: 1, value, off, unavailable }
  },
  change: (view, value, details) =>
    view.controller().changeVolume(value, details.reason, details.event),
}

type SliderProps = {
  disabled: boolean
  orientation: Orientation
  thumbAlignment: 'center' | 'edge' | 'edge-client-only'
  locale: Intl.LocalesArgument | undefined
  render: unknown
  step: number
  largeStep: number
}

/** The Slider's Root with the Media Player's value, range and changes. */
function setupSlider(
  kind: SliderKind,
  props: SliderProps,
  { attrs, emit, slots, expose }: SetupContext<typeof sliderEmits>,
) {
  const view = useMediaPlayerView(kind.part)
  if (kind.part === 'Seek') provide(SeekOrientationKey, () => props.orientation)
  const setInner = useExposedSlider(expose)
  return () => {
    const { max, value, off, unavailable } = kind.values(view)
    return h(
      SliderRoot as Component,
      {
        ...attrs,
        ...(unavailable ? { 'data-unavailable': '' } : undefined),
        ref: setInner,
        orientation: props.orientation,
        step: props.step,
        largeStep: props.largeStep,
        thumbAlignment: props.thumbAlignment,
        locale: props.locale,
        render: props.render,
        min: 0,
        max,
        value,
        disabled: props.disabled || view.disabled.value || off,
        onValueChange(changed: number | number[], details: SliderChangeEventDetails) {
          emit('valueChange', changed as number, details)
          if (!details.isCanceled) kind.change(view, changed as number, details)
        },
        onValueCommitted(changed: number | readonly number[], details: SliderCommitEventDetails) {
          emit('valueCommitted', changed as number, details)
          kind.commit?.(view, changed as number, details)
        },
      },
      slots,
    )
  }
}

/**
 * The seek bar: Slider's Root with the current time as its value and the duration as its maximum.
 * Disabled until the duration is known and while there is an error. Renders a `<div>` element.
 */
export const MediaPlayerSeek = /* @__PURE__ */ defineComponent({
  name: 'MediaPlayerSeek',
  inheritAttrs: false,
  props: {
    ...BOUND_SLIDER_PROPS,
    /** Whether the slider should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /** The component orientation. @default 'horizontal' */
    orientation: {
      type: String as PropType<Orientation>,
      default: 'horizontal',
    },
    /** How the thumb is aligned relative to the Control at the start or the end. @default 'center' */
    thumbAlignment: {
      type: String as PropType<'center' | 'edge' | 'edge-client-only'>,
      default: 'center',
    },
    /** The locale used by `Intl.NumberFormat` when formatting the value. */
    locale: { type: null as unknown as PropType<Intl.LocalesArgument>, default: undefined },
    render: renderProp<MediaPlayerSeekState>(),
    /** The granularity with which the time changes with the arrow keys and a pointer. @default 1 */
    step: { type: Number, default: 1 },
    /** The seconds Shift and an arrow key, or Page Up and Page Down, seek by. @default 10 */
    largeStep: { type: Number, default: 10 },
  },
  emits: sliderEmits,
  setup: (props, context) => setupSlider(seekKind, props as SliderProps, context),
})

/**
 * The volume slider: Slider's Root from 0 to 1, at 0 while muted. Disabled with
 * `data-unavailable` where the volume cannot be set. Renders a `<div>` element.
 */
export const MediaPlayerVolume = /* @__PURE__ */ defineComponent({
  name: 'MediaPlayerVolume',
  inheritAttrs: false,
  props: {
    ...BOUND_SLIDER_PROPS,
    /** Whether the slider should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /** The component orientation. @default 'horizontal' */
    orientation: {
      type: String as PropType<Orientation>,
      default: 'horizontal',
    },
    /** How the thumb is aligned relative to the Control at the start or the end. @default 'center' */
    thumbAlignment: {
      type: String as PropType<'center' | 'edge' | 'edge-client-only'>,
      default: 'center',
    },
    /** The locale used by `Intl.NumberFormat` when formatting the value. */
    locale: { type: null as unknown as PropType<Intl.LocalesArgument>, default: undefined },
    render: renderProp<MediaPlayerVolumeState>(),
    /** The granularity with which the volume changes with the arrow keys and a pointer. @default 0.05 */
    step: { type: Number, default: 0.05 },
    /** The volume change with Shift and an arrow key, or with Page Up and Page Down. @default 0.1 */
    largeStep: { type: Number, default: 0.1 },
  },
  emits: sliderEmits,
  setup: (props, context) => setupSlider(volumeKind, props as SliderProps, context),
})

type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }

const THUMB_PROPS = {
  /** A function which returns a string value for the `aria-label` attribute of the `input`. */
  getAriaLabel: { type: Function as PropType<((index: number) => string) | null>, default: null },
  /** A function which returns a string value for the `aria-valuetext` attribute of the `input`. */
  getAriaValueText: {
    type: Function as PropType<
      ((formattedValue: string, value: number, index: number) => string) | null
    >,
    default: null,
  },
  /** The index of the thumb, which corresponds to the index of its value in the value array. */
  index: Number,
  /** A ref to access the nested input element. */
  inputRef: { type: [Object, Function] as PropType<InputRefProp>, default: undefined },
  /** Optional tab index attribute forwarded to the `input`. */
  tabIndex: Number,
  render: renderProp<SliderRootState>(),
}

interface ThumbOptions {
  name: string
  part: string
  extraProps: { disabled: { type: BooleanConstructor; default: boolean } } & typeof THUMB_PROPS
  getDefaults(view: PlayerView): { label: string; valueText: string }
}

function defineMediaPlayerThumb(options: ThumbOptions) {
  return defineComponent({
    name: options.name,
    inheritAttrs: false,
    props: { ...options.extraProps },
    setup(props, { attrs, slots, expose }) {
      const view = useMediaPlayerView(options.part)
      const setInner = useExposedSlider(expose)
      return () => {
        const {
          'aria-label': ariaLabel,
          'aria-labelledby': ariaLabelledBy,
          ...rest
        } = attrs as Record<string, unknown>
        const { label, valueText } = options.getDefaults(view)
        return h(
          SliderThumb as Component,
          {
            'aria-label': ariaLabel ?? (ariaLabelledBy ? undefined : label),
            'aria-labelledby': ariaLabelledBy,
            'aria-valuetext': valueText,
            disabled: props.disabled,
            getAriaLabel: props.getAriaLabel,
            getAriaValueText: props.getAriaValueText,
            index: props.index,
            inputRef: props.inputRef,
            tabIndex: props.tabIndex,
            render: props.render,
            ...rest,
            ref: setInner,
          },
          slots,
        )
      }
    },
  })
}

/**
 * The seek bar's thumb, with a native `<input type="range">` named "Seek" whose value text is
 * "{current} of {duration}". Renders a `<div>` element.
 */
export const MediaPlayerSeekThumb = /* @__PURE__ */ defineMediaPlayerThumb({
  name: 'MediaPlayerSeekThumb',
  part: 'SeekThumb',
  extraProps: {
    /** Whether the thumb should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    ...THUMB_PROPS,
  },
  getDefaults: (view) => ({
    label: view.labels.value.seek,
    valueText: getMediaPlayerSeekValueText({
      currentTime: getMediaPlayerSeekValues(view.snapshot.value).shownTime,
      duration: view.snapshot.value.duration,
      labels: view.labels.value,
      locale: view.locale.value,
    }),
  }),
})

/**
 * The volume slider's thumb, with a native `<input type="range">` named "Volume" whose value
 * text is the locale's percent, or "Muted". Renders a `<div>` element.
 */
export const MediaPlayerVolumeThumb = /* @__PURE__ */ defineMediaPlayerThumb({
  name: 'MediaPlayerVolumeThumb',
  part: 'VolumeThumb',
  extraProps: {
    /** Whether the thumb should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    ...THUMB_PROPS,
  },
  getDefaults: (view) => ({
    label: view.labels.value.volume,
    valueText: getMediaPlayerVolumeValueText({
      volume: view.snapshot.value.volume,
      muted: view.snapshot.value.muted,
      labels: view.labels.value,
      locale: view.locale.value,
    }),
  }),
})

export const MediaPlayer: {
  Root: typeof MediaPlayerRoot
  Media: typeof MediaPlayerMedia
  Controls: typeof MediaPlayerControls
  PlayButton: typeof MediaPlayerPlayButton
  SeekButton: typeof MediaPlayerSeekButton
  Seek: typeof MediaPlayerSeek
  SeekControl: typeof SliderControl
  SeekTrack: typeof SliderTrack
  SeekBuffered: typeof MediaPlayerSeekBuffered
  SeekIndicator: typeof SliderIndicator
  SeekThumb: typeof MediaPlayerSeekThumb
  Time: typeof MediaPlayerTime
  MuteButton: typeof MediaPlayerMuteButton
  Volume: typeof MediaPlayerVolume
  VolumeControl: typeof SliderControl
  VolumeTrack: typeof SliderTrack
  VolumeIndicator: typeof SliderIndicator
  VolumeThumb: typeof MediaPlayerVolumeThumb
  CaptionsButton: typeof MediaPlayerCaptionsButton
  PictureInPictureButton: typeof MediaPlayerPictureInPictureButton
  FullscreenButton: typeof MediaPlayerFullscreenButton
  Error: typeof MediaPlayerError
} = {
  Root: MediaPlayerRoot,
  Media: MediaPlayerMedia,
  Controls: MediaPlayerControls,
  PlayButton: MediaPlayerPlayButton,
  SeekButton: MediaPlayerSeekButton,
  Seek: MediaPlayerSeek,
  SeekControl: SliderControl,
  SeekTrack: SliderTrack,
  SeekBuffered: MediaPlayerSeekBuffered,
  SeekIndicator: SliderIndicator,
  SeekThumb: MediaPlayerSeekThumb,
  Time: MediaPlayerTime,
  MuteButton: MediaPlayerMuteButton,
  Volume: MediaPlayerVolume,
  VolumeControl: SliderControl,
  VolumeTrack: SliderTrack,
  VolumeIndicator: SliderIndicator,
  VolumeThumb: MediaPlayerVolumeThumb,
  CaptionsButton: MediaPlayerCaptionsButton,
  PictureInPictureButton: MediaPlayerPictureInPictureButton,
  FullscreenButton: MediaPlayerFullscreenButton,
  Error: MediaPlayerError,
}
