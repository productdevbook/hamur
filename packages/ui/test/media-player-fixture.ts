import { expect, vi } from 'vitest'
import * as styles from '../styles/media-player.ts'
import { cn } from '../styles/utils.ts'

export const button = { variant: 'ghost', size: 'icon-sm' } as const

const speaker =
  'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z'

export const icons = {
  play: ['M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z'],
  pause: ['rect 14', 'rect 5'],
  back: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
  forward: ['M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8', 'M21 3v5h-5'],
  volume: [speaker, 'M16 9a5 5 0 0 1 0 6', 'M19.364 18.364a9 9 0 0 0 0-12.728'],
  muted: [speaker, 'M22 9 16 15', 'M16 9 22 15'],
  captions: ['rect 3', 'M7 15h4M15 15h2M7 11h2M13 11h4'],
  pictureInPicture: ['M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4', 'rect 12'],
  enterFullscreen: [
    'M8 3H5a2 2 0 0 0-2 2v3',
    'M21 8V5a2 2 0 0 0-2-2h-3',
    'M3 16v3a2 2 0 0 0 2 2h3',
    'M16 21h3a2 2 0 0 0 2-2v-3',
  ],
  exitFullscreen: [
    'M8 3v3a2 2 0 0 1-2 2H3',
    'M21 8h-3a2 2 0 0 1-2-2V3',
    'M3 16h3a2 2 0 0 1 2 2v3',
    'M16 21v-3a2 2 0 0 1 2-2h3',
  ],
}

export type Part =
  | 'root'
  | 'media'
  | 'controls'
  | 'play'
  | 'seekButton'
  | 'seek'
  | 'seekControl'
  | 'seekTrack'
  | 'seekBuffered'
  | 'seekIndicator'
  | 'seekThumb'
  | 'time'
  | 'mute'
  | 'volume'
  | 'volumeControl'
  | 'volumeTrack'
  | 'volumeIndicator'
  | 'volumeThumb'
  | 'captions'
  | 'pictureInPicture'
  | 'fullscreen'

export type IconPart = 'play' | 'pause' | 'volume' | 'muted' | 'enterFullscreen' | 'exitFullscreen'

/** Each part's classes with the framework's `buttonVariants`, and `mt-4` last on the Root. */
export function classNames(variants: (props: typeof button) => string): Record<Part, string> {
  const ghost = (...own: string[]) =>
    cn(variants(button), styles.mediaPlayerButtonClassName, ...own)
  return {
    root: cn(styles.mediaPlayerClassName, 'mt-4'),
    media: styles.mediaPlayerMediaClassName,
    controls: styles.mediaPlayerControlsClassName,
    play: ghost(styles.mediaPlayerPlayButtonClassName),
    seekButton: ghost(),
    seek: styles.mediaPlayerSeekClassName,
    seekControl: styles.mediaPlayerSliderControlClassName,
    seekTrack: styles.mediaPlayerSliderTrackClassName,
    seekBuffered: styles.mediaPlayerSeekBufferedClassName,
    seekIndicator: styles.mediaPlayerSliderIndicatorClassName,
    seekThumb: styles.mediaPlayerSliderThumbClassName,
    time: styles.mediaPlayerTimeClassName,
    mute: ghost(styles.mediaPlayerMuteButtonClassName),
    volume: styles.mediaPlayerVolumeClassName,
    volumeControl: styles.mediaPlayerSliderControlClassName,
    volumeTrack: styles.mediaPlayerSliderTrackClassName,
    volumeIndicator: styles.mediaPlayerSliderIndicatorClassName,
    volumeThumb: styles.mediaPlayerSliderThumbClassName,
    captions: ghost(styles.mediaPlayerCaptionsButtonClassName),
    pictureInPicture: ghost(styles.mediaPlayerPictureInPictureButtonClassName),
    fullscreen: ghost(styles.mediaPlayerFullscreenButtonClassName),
  }
}

export const iconClassNames: Record<IconPart, string> = {
  play: styles.mediaPlayerPlayIconClassName,
  pause: styles.mediaPlayerPauseIconClassName,
  volume: styles.mediaPlayerVolumeIconClassName,
  muted: styles.mediaPlayerMutedIconClassName,
  enterFullscreen: styles.mediaPlayerEnterFullscreenIconClassName,
  exitFullscreen: styles.mediaPlayerExitFullscreenIconClassName,
}

export const errorClassName = styles.mediaPlayerErrorClassName

const slots: Record<Part, string> = {
  root: 'media-player',
  media: 'media-player-media',
  controls: 'media-player-controls',
  play: 'media-player-play-button',
  seekButton: 'media-player-seek-button',
  seek: 'media-player-seek',
  seekControl: 'media-player-seek-control',
  seekTrack: 'media-player-seek-track',
  seekBuffered: 'media-player-seek-buffered',
  seekIndicator: 'media-player-seek-indicator',
  seekThumb: 'media-player-seek-thumb',
  time: 'media-player-time',
  mute: 'media-player-mute-button',
  volume: 'media-player-volume',
  volumeControl: 'media-player-volume-control',
  volumeTrack: 'media-player-volume-track',
  volumeIndicator: 'media-player-volume-indicator',
  volumeThumb: 'media-player-volume-thumb',
  captions: 'media-player-captions-button',
  pictureInPicture: 'media-player-picture-in-picture-button',
  fullscreen: 'media-player-fullscreen-button',
}

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

function all(part: Part) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${slots[part]}"]`)]
}

function paths(svg: Element) {
  return [...svg.children].map((c) => c.getAttribute('d') ?? `rect ${c.getAttribute('x')}`)
}

function svgs(element: Element) {
  return [...element.querySelectorAll('svg')]
}

/**
 * The paused player of the hero: each part's classes (as sets, since Angular writes them one by
 * one), a group named "Media player" around the `<video>`, the buttons named by `labels` with
 * lucide's icons hidden from assistive technology (both of a toggle's, CSS shows one), the Back
 * and Forward icons picked by the sign of `amount`, the two range inputs named Seek and Volume,
 * the two times, and no Error while there is no media error.
 */
export async function expectPlayer(want: Record<Part, string>) {
  await vi.waitFor(() => expect(all('volumeThumb')).toHaveLength(1))
  for (const part of Object.keys(slots) as Part[]) {
    for (const element of all(part)) {
      expect(sorted(element.getAttribute('class') ?? '')).toEqual(sorted(want[part]))
    }
  }
  const [root] = all('root')
  expect(root.getAttribute('role')).toBe('group')
  expect(root.getAttribute('aria-label')).toBe('Media player')
  expect(all('media')[0].tagName).toBe('VIDEO')
  const named: [Part, string][] = [
    ['play', 'Play'],
    ['mute', 'Mute'],
    ['captions', 'Show captions'],
    ['pictureInPicture', 'Enter picture-in-picture'],
    ['fullscreen', 'Enter fullscreen'],
  ]
  for (const [part, label] of named) {
    const [element] = all(part)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.getAttribute('aria-label')).toBe(label)
    expect(svgs(element).every((svg) => svg.getAttribute('aria-hidden') === 'true')).toBe(true)
  }
  const toggles: [Part, IconPart[]][] = [
    ['play', ['play', 'pause']],
    ['mute', ['volume', 'muted']],
    ['fullscreen', ['enterFullscreen', 'exitFullscreen']],
  ]
  for (const [part, pair] of toggles) {
    const drawn = svgs(all(part)[0])
    expect(drawn.map(paths)).toEqual(pair.map((name) => icons[name]))
    expect(drawn.map((svg) => sorted(svg.getAttribute('class') ?? ''))).toEqual(
      pair.map((name) => sorted(iconClassNames[name])),
    )
  }
  expect(svgs(all('captions')[0]).map(paths)).toEqual([icons.captions])
  expect(svgs(all('pictureInPicture')[0]).map(paths)).toEqual([icons.pictureInPicture])
  const [back, forward] = all('seekButton')
  expect(back.getAttribute('aria-label')).toBe('Back 10 seconds')
  expect(svgs(back).map(paths)).toEqual([icons.back])
  expect(forward.getAttribute('aria-label')).toBe('Forward 10 seconds')
  expect(svgs(forward).map(paths)).toEqual([icons.forward])
  expect(all('seekThumb')[0].querySelector('input')?.getAttribute('aria-label')).toBe('Seek')
  expect(all('volumeThumb')[0].querySelector('input')?.getAttribute('aria-label')).toBe('Volume')
  expect(all('seekBuffered')[0].getAttribute('aria-hidden')).toBe('true')
  expect(all('time').map((time) => [time.tagName, time.getAttribute('data-type')])).toEqual([
    ['TIME', 'current'],
    ['TIME', 'duration'],
  ])
  expect(document.querySelector('[data-slot="media-player-error"]')).toBeNull()
}

/**
 * A media error (code 4, "unsupported") renders the Error as an alert with its classes and the
 * label of the error, and marks the Root.
 */
export async function expectError(
  className: string,
  press: (action: () => void) => unknown = (a) => a(),
) {
  await vi.waitFor(() => expect(all('media')).toHaveLength(1))
  const [media] = all('media')
  expect(document.querySelector('[data-slot="media-player-error"]')).toBeNull()
  await press(() => {
    Object.defineProperty(media, 'error', { configurable: true, value: { code: 4 } })
    media.dispatchEvent(new Event('error'))
  })
  await vi.waitFor(() =>
    expect(document.querySelector('[data-slot="media-player-error"]')).not.toBeNull(),
  )
  const error = document.querySelector<HTMLElement>('[data-slot="media-player-error"]')!
  expect(error.getAttribute('role')).toBe('alert')
  expect(error.getAttribute('data-error')).toBe('unsupported')
  expect(sorted(error.getAttribute('class') ?? '')).toEqual(sorted(className))
  expect(error.textContent?.trim()).toBe('The media format is not supported.')
  expect(all('root')[0].hasAttribute('data-error')).toBe(true)
}
