import type { ImageLoadingStatus } from './avatar'
import { REASONS } from './events'
import type { ChangeEventDetails } from './events'

export type AnimatedImagePlayingChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.initial
  | typeof REASONS.reducedMotion
  | typeof REASONS.imperativeAction

export type AnimatedImagePlayingChangeEventDetails =
  ChangeEventDetails<AnimatedImagePlayingChangeReason>

export interface AnimatedImageLabels {
  /** The PlayControl's name while playing. */
  pause: string
  /** The PlayControl's name while stopped. */
  play: string
}

export interface AnimatedImageRootActions {
  play(): void
  pause(): void
}

export interface AnimatedImageState {
  playing: boolean
  reducedMotion: boolean
}

export interface AnimatedImageImageState {
  playing: boolean
  imageLoadingStatus: ImageLoadingStatus
}

export interface AnimatedImageStillState {
  visible: boolean
}

export const DEFAULT_ANIMATED_IMAGE_LABELS: AnimatedImageLabels = {
  pause: 'Stop animation',
  play: 'Play animation',
}

export function getAnimatedImageLabels(
  labels: Partial<AnimatedImageLabels> | undefined,
): AnimatedImageLabels {
  return {
    pause: labels?.pause ?? DEFAULT_ANIMATED_IMAGE_LABELS.pause,
    play: labels?.play ?? DEFAULT_ANIMATED_IMAGE_LABELS.play,
  }
}

/** The PlayControl's `aria-label`: what a press does, unless the app names the control itself. */
export function getAnimatedImagePlayControlLabel(options: {
  label: string | undefined
  labelledBy: string | undefined
  text: string
  labels: Partial<AnimatedImageLabels> | undefined
  playing: boolean
}): string | undefined {
  if (options.label !== undefined) return options.label
  if (options.labelledBy !== undefined || options.text.trim() !== '') return undefined
  return getAnimatedImageLabels(options.labels)[options.playing ? 'pause' : 'play']
}

export type AnimatedImagePlaybackEvent =
  | 'control-press'
  | 'play'
  | 'pause'
  | 'reduced-motion-initial'
  | 'reduced-motion-change'

export interface AnimatedImagePlaybackChange {
  playing: boolean
  reason: AnimatedImagePlayingChangeReason
}

const PLAYBACK = {
  play: { playing: true, reason: REASONS.imperativeAction },
  pause: { playing: false, reason: REASONS.imperativeAction },
  'reduced-motion-initial': { playing: false, reason: REASONS.initial },
  'reduced-motion-change': { playing: false, reason: REASONS.reducedMotion },
} as const

/** The change an event asks for; `null` when the image is already that way. */
export function getAnimatedImagePlaybackChange(
  playing: boolean,
  event: AnimatedImagePlaybackEvent,
): AnimatedImagePlaybackChange | null {
  const change =
    event === 'control-press'
      ? { playing: !playing, reason: REASONS.triggerPress }
      : PLAYBACK[event]
  return change.playing === playing ? null : change
}

export interface AnimatedImageSource {
  src?: string | undefined
  srcSet?: string | undefined
  sizes?: string | undefined
  stillSrc?: string | undefined
}

/** What the `img` loads: `stillSrc` takes the place of the whole source set while stopped. */
export function getAnimatedImageSource(
  source: AnimatedImageSource,
  playing: boolean,
): Omit<AnimatedImageSource, 'stillSrc'> {
  return !playing && source.stillSrc
    ? { src: source.stillSrc, srcSet: undefined, sizes: undefined }
    : { src: source.src, srcSet: source.srcSet, sizes: source.sizes }
}

export const ANIMATED_IMAGE_REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** A URL as the one candidate of a `srcset`, which splits at white space and trims commas. */
export function getAnimatedImageSrcSet(url: string) {
  return url
    .trim()
    .replace(/\s/g, encodeURIComponent)
    .replace(/^,+|,+$/g, (commas) => '%2C'.repeat(commas.length))
}

export interface AnimatedImageStillFacts {
  playing: boolean
  imageLoadingStatus: ImageLoadingStatus
  /** Whether the canvas is in the page. */
  stillMounted: boolean
  /** Whether a first frame is drawn on it. */
  stillDrawn: boolean
}

export function isAnimatedImageStillVisible(facts: AnimatedImageStillFacts) {
  return !facts.playing && facts.stillMounted && facts.stillDrawn
}

/**
 * Whether the `img` is made transparent: under its still, and while it loads for one, when it would
 * move already. A failed image and one that could not be drawn stay visible.
 */
export function isAnimatedImageHidden(facts: AnimatedImageStillFacts) {
  return (
    !facts.playing &&
    facts.stillMounted &&
    (facts.imageLoadingStatus === 'loading' ||
      (facts.imageLoadingStatus === 'loaded' && facts.stillDrawn))
  )
}

/** The canvas size: `density` undoes the scaling a `srcset` candidate's natural size has had. */
export function getAnimatedImageStillSize(options: {
  naturalWidth: number
  naturalHeight: number
  density: number
}) {
  const density = Math.max(1, options.density)
  return {
    width: Math.max(1, Math.round(options.naturalWidth * density)),
    height: Math.max(1, Math.round(options.naturalHeight * density)),
  }
}

export interface AnimatedImageWarningFacts {
  controlled: boolean
  /** Whether it plays unless someone stops it. */
  startsPlaying: boolean
  hasControl: boolean
  controlFollowsImage: boolean
  hasImage: boolean
  hasAlt: boolean
  hasStillSrc: boolean
  hasStill: boolean
}

export function getAnimatedImageWarnings(facts: AnimatedImageWarningFacts): string[] {
  const warnings: string[] = []
  if (!facts.controlled && facts.startsPlaying && !facts.hasControl) {
    warnings.push(ANIMATED_IMAGE_CONTROL_WARNING)
  }
  if (facts.controlFollowsImage) warnings.push(ANIMATED_IMAGE_ORDER_WARNING)
  if (facts.hasImage && !facts.hasAlt) warnings.push(ANIMATED_IMAGE_ALT_WARNING)
  if (facts.hasImage && !facts.hasStillSrc && !facts.hasStill) {
    warnings.push(ANIMATED_IMAGE_STILL_WARNING)
  }
  return warnings
}

export const ANIMATED_IMAGE_CONTROL_WARNING =
  'AnimatedImage: the image plays by itself but no AnimatedImage.PlayControl is rendered, so ' +
  'users cannot stop it (WCAG 2.2.2 Pause, Stop, Hide). Render an AnimatedImage.PlayControl ' +
  'inside AnimatedImage.Root, or control `playing` from a setting of the page.'

export const ANIMATED_IMAGE_ORDER_WARNING =
  'AnimatedImage: the PlayControl follows the Image, so keyboard and screen reader users reach ' +
  'the moving image before the control that stops it. Place AnimatedImage.PlayControl before ' +
  'AnimatedImage.Image, and lay it over the image with CSS.'

export const ANIMATED_IMAGE_ALT_WARNING =
  'AnimatedImage: the Image has no `alt` attribute, so a screen reader may read its file name. ' +
  'Describe the image in `alt`, or pass `alt=""` when it is decorative.'

export const ANIMATED_IMAGE_STILL_WARNING =
  'AnimatedImage: the Image has no `stillSrc` and no AnimatedImage.Still is rendered, so nothing ' +
  'can take the place of the moving image and stopping it does nothing. Pass the first frame as ' +
  '`stillSrc`, or render an AnimatedImage.Still after the Image.'
