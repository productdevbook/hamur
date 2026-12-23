import { describe, expect, it } from 'vitest'
import {
  ANIMATED_IMAGE_ALT_WARNING,
  ANIMATED_IMAGE_CONTROL_WARNING,
  ANIMATED_IMAGE_ORDER_WARNING,
  ANIMATED_IMAGE_STILL_WARNING,
  getAnimatedImageDensity,
  getAnimatedImageLabels,
  getAnimatedImagePlayControlLabel,
  getAnimatedImagePlaybackChange,
  getAnimatedImageSource,
  getAnimatedImageSrcSet,
  getAnimatedImageStillSize,
  getAnimatedImageWarnings,
  isAnimatedImageHidden,
  isAnimatedImageStillVisible,
} from '../src'

describe('animated image labels', () => {
  it('merges the overrides over the English defaults', () => {
    expect(getAnimatedImageLabels(undefined)).toEqual({
      pause: 'Stop animation',
      play: 'Play animation',
    })
    expect(getAnimatedImageLabels({ pause: 'Durdur' })).toEqual({
      pause: 'Durdur',
      play: 'Play animation',
    })
  })

  it('names the control by what a press does unless the app names it', () => {
    const none = { label: undefined, labelledBy: undefined, text: ' ', labels: undefined }
    expect(getAnimatedImagePlayControlLabel({ ...none, playing: true })).toBe('Stop animation')
    expect(getAnimatedImagePlayControlLabel({ ...none, playing: false })).toBe('Play animation')
    expect(getAnimatedImagePlayControlLabel({ ...none, label: 'GIF', playing: true })).toBe('GIF')
    expect(getAnimatedImagePlayControlLabel({ ...none, labelledBy: 'id', playing: true })).toBe(
      undefined,
    )
    expect(getAnimatedImagePlayControlLabel({ ...none, text: 'Stop', playing: true })).toBe(
      undefined,
    )
  })
})

describe('getAnimatedImagePlaybackChange', () => {
  it.each([
    { event: 'control-press', playing: true, change: { playing: false, reason: 'trigger-press' } },
    { event: 'control-press', playing: false, change: { playing: true, reason: 'trigger-press' } },
    { event: 'play', playing: false, change: { playing: true, reason: 'imperative-action' } },
    { event: 'play', playing: true, change: null },
    { event: 'pause', playing: true, change: { playing: false, reason: 'imperative-action' } },
    { event: 'pause', playing: false, change: null },
    {
      event: 'reduced-motion-initial',
      playing: true,
      change: { playing: false, reason: 'initial' },
    },
    { event: 'reduced-motion-initial', playing: false, change: null },
    {
      event: 'reduced-motion-change',
      playing: true,
      change: { playing: false, reason: 'reduced-motion' },
    },
    { event: 'reduced-motion-change', playing: false, change: null },
  ] as const)('$event while playing is $playing', ({ event, playing, change }) => {
    expect(getAnimatedImagePlaybackChange(playing, event)).toEqual(change)
  })
})

describe('animated image source', () => {
  const source = { src: 'a.gif', srcSet: 'a2.gif 2x', sizes: '100vw' }

  it('replaces the whole source set with the still while stopped', () => {
    const withStill = { ...source, stillSrc: 'a.jpg' }
    expect(getAnimatedImageSource(withStill, true)).toEqual(source)
    expect(getAnimatedImageSource(withStill, false)).toEqual({
      src: 'a.jpg',
      srcSet: undefined,
      sizes: undefined,
    })
  })

  it('keeps the animated source while stopped without a still', () => {
    expect(getAnimatedImageSource(source, false)).toEqual(source)
  })

  it('writes a URL as one srcset candidate', () => {
    expect(getAnimatedImageSrcSet('/a,b.jpg')).toBe('/a,b.jpg')
    expect(getAnimatedImageSrcSet(' /my cat.jpg ')).toBe('/my%20cat.jpg')
    expect(getAnimatedImageSrcSet(',/a.jpg,,')).toBe('%2C/a.jpg%2C%2C')
  })
})

describe('animated image still', () => {
  const stopped = {
    playing: false,
    imageLoadingStatus: 'loaded',
    drawsStill: true,
    animationShown: true,
    stillMounted: true,
    stillDrawn: true,
  } as const

  const withStillSrc = { drawsStill: false, stillMounted: false, stillDrawn: false }

  it.each([
    { name: 'stopped', facts: stopped, still: true, hidden: true },
    { name: 'playing', facts: { ...stopped, playing: true }, still: false, hidden: false },
    {
      name: 'stopped with no canvas',
      facts: { ...stopped, stillMounted: false, stillDrawn: false },
      still: false,
      hidden: false,
    },
    {
      name: 'stopped with nothing drawn',
      facts: { ...stopped, stillDrawn: false },
      still: false,
      hidden: true,
    },
    {
      name: 'stopped while the first image loads',
      facts: { ...stopped, imageLoadingStatus: 'loading', stillDrawn: false },
      still: false,
      hidden: true,
    },
    {
      name: 'stopped while the next image loads',
      facts: { ...stopped, imageLoadingStatus: 'loading' },
      still: true,
      hidden: true,
    },
    ...(['loading', 'loaded'] as const).map((imageLoadingStatus) => ({
      name: `stopped before \`stillSrc\` took over, ${imageLoadingStatus}`,
      facts: { ...stopped, ...withStillSrc, imageLoadingStatus },
      still: false,
      hidden: true,
    })),
    {
      name: 'stopped with `stillSrc` shown',
      facts: { ...stopped, ...withStillSrc, animationShown: false },
      still: false,
      hidden: false,
    },
    {
      name: 'stopped after an error',
      facts: { ...stopped, imageLoadingStatus: 'error', stillDrawn: false },
      still: false,
      hidden: false,
    },
  ] as const)('$name', ({ facts, still, hidden }) => {
    expect(isAnimatedImageStillVisible(facts)).toBe(still)
    expect(isAnimatedImageHidden(facts)).toBe(hidden)
  })

  it('sizes the canvas in the pixels of the file', () => {
    const natural = { naturalWidth: 101, naturalHeight: 50 }
    expect(getAnimatedImageStillSize({ ...natural, density: 1 })).toEqual({
      width: 101,
      height: 50,
    })
    expect(getAnimatedImageStillSize({ ...natural, density: 1.5 })).toEqual({
      width: 152,
      height: 75,
    })
    expect(getAnimatedImageStillSize({ ...natural, density: 0.5 })).toEqual({
      width: 101,
      height: 50,
    })
  })

  it('keeps the canvas small enough to be drawn', () => {
    const { width, height } = getAnimatedImageStillSize({
      naturalWidth: 8000,
      naturalHeight: 4000,
      density: 2,
    })
    expect(width * height).toBeLessThanOrEqual(4096 * 4096)
    expect(width / height).toBeCloseTo(2, 2)
  })

  it.each([
    { srcSet: '', density: 1 },
    { srcSet: 'a.gif', density: 1 },
    { srcSet: 'a.gif 1x, b.gif 3x', density: 1 },
    { srcSet: 'b.gif, a.gif 1.5x', density: 1.5 },
    { srcSet: 'b.gif 400w,a.gif 800w', density: 4 },
    { srcSet: 'a.gif?x,y 2x, a.gif 3x', density: 3 },
    { srcSet: 'b.gif 2x', density: 1 },
  ])('reads the density of the shown file from "$srcSet"', ({ srcSet, density }) => {
    expect(
      getAnimatedImageDensity({
        srcSet,
        currentSrc: 'https://hamur.dev/a.gif',
        naturalWidth: 200,
        resolveUrl: (url) => new URL(url, 'https://hamur.dev/').href,
      }),
    ).toBe(density)
  })
})

describe('getAnimatedImageWarnings', () => {
  const fine = {
    controlled: false,
    startsPlaying: true,
    hasControl: true,
    controlFollowsImage: false,
    hasImage: true,
    hasAlt: true,
    hasStillSrc: true,
    hasStill: false,
  }

  it.each([
    { name: 'nothing', facts: {}, warnings: [] },
    {
      name: 'no control',
      facts: { hasControl: false },
      warnings: [ANIMATED_IMAGE_CONTROL_WARNING],
    },
    {
      name: 'no control, controlled',
      facts: { hasControl: false, controlled: true },
      warnings: [],
    },
    {
      name: 'no control, stopped by default',
      facts: { hasControl: false, startsPlaying: false },
      warnings: [],
    },
    {
      name: 'the control after the image',
      facts: { controlFollowsImage: true },
      warnings: [ANIMATED_IMAGE_ORDER_WARNING],
    },
    { name: 'no alt', facts: { hasAlt: false }, warnings: [ANIMATED_IMAGE_ALT_WARNING] },
    { name: 'no still', facts: { hasStillSrc: false }, warnings: [ANIMATED_IMAGE_STILL_WARNING] },
    { name: 'a Still part', facts: { hasStillSrc: false, hasStill: true }, warnings: [] },
    {
      name: 'no image',
      facts: { hasImage: false, hasAlt: false, hasStillSrc: false },
      warnings: [],
    },
  ])('$name', ({ facts, warnings }) => {
    expect(getAnimatedImageWarnings({ ...fine, ...facts })).toEqual(warnings)
  })
})
