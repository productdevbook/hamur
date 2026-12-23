import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, waitFor } from '@mui/internal-test-utils'
import {
  AnimatedImage,
  AnimatedImageFixture,
  APNG,
  BROKEN,
  Controlled,
  GIF,
  OTHER,
  PAUSE,
  PLAY,
  STILL,
  WEBP,
  byTestId,
  image,
  perform,
  playControl,
  ported,
  readPixel,
  realWait,
  reasons,
  root,
  setReducedMotion,
  settle,
  sourceOf,
  still,
  stubCanvas,
  stubImage,
  stubReducedMotion,
  values,
} from './fixtures'

/**
 * The behavior tests of AnimatedImage. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 */
describe.skipIf(!ported)('<AnimatedImage />', () => {
  const { render, renderToString } = createRenderer()

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('markup', () => {
    it('renders a div', async () => {
      await render(<AnimatedImageFixture />)

      expect(root().tagName).toBe('DIV')
    })

    it('renders a button before the image, described by it and without a pressed state', async () => {
      await render(<AnimatedImageFixture />)
      await settle()

      expect(root()).toHaveAttribute('data-playing')
      expect(root()).not.toHaveAttribute('data-reduced-motion')
      expect(playControl().tagName).toBe('BUTTON')
      expect(playControl()).toHaveAttribute('type', 'button')
      expect(playControl()).toHaveAccessibleName(PAUSE)
      expect(playControl()).not.toHaveAttribute('aria-pressed')
      expect(image().tagName).toBe('IMG')
      expect(image().id).not.toBe('')
      expect(playControl()).toHaveAttribute('aria-describedby', image().id)
      expect(image()).toHaveAttribute('alt', 'A cat on a keyboard')
      expect(
        playControl().compareDocumentPosition(image()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('renders no picture without stillSrc', async () => {
      await render(<AnimatedImageFixture />)

      expect(image().closest('picture')).toBe(null)
      expect(root().querySelector('source')).toBe(null)
    })

    it('keeps the class of the app on the img inside the picture', async () => {
      await render(<AnimatedImageFixture imageProps={{ stillSrc: STILL, className: 'mine' }} />)

      expect(image().tagName).toBe('IMG')
      expect(image()).toHaveClass('mine')
      expect(image().parentElement!.tagName).toBe('PICTURE')
      expect(image().parentElement).not.toHaveClass('mine')
    })
  })

  describe('PlayControl', () => {
    it('stops and plays on a click, its name following', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<AnimatedImageFixture rootProps={{ onPlayingChange }} />)

      await user.click(playControl())
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)
      expect(playControl()).not.toHaveAttribute('aria-pressed')

      await user.click(playControl())
      expect(root()).toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PAUSE)
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(reasons(onPlayingChange)).toEqual(['trigger-press', 'trigger-press'])
    })

    it('is pressed with Enter and Space and keeps focus', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<AnimatedImageFixture rootProps={{ onPlayingChange }} />)
      await act(async () => byTestId('before').focus())
      await user.keyboard('{Tab}')
      expect(playControl()).toHaveFocus()
      expect(onPlayingChange).not.toHaveBeenCalled()

      await user.keyboard('{Enter}')
      expect(values(onPlayingChange)).toEqual([false])
      expect(playControl()).toHaveFocus()

      await user.keyboard(' ')
      expect(values(onPlayingChange)).toEqual([false, true])
      expect(playControl()).toHaveFocus()
    })

    it('takes its names from labels', async () => {
      const { user } = await render(
        <AnimatedImageFixture rootProps={{ labels: { pause: 'Anhalten', play: 'Starten' } }} />,
      )

      expect(playControl()).toHaveAccessibleName('Anhalten')
      await user.click(playControl())
      expect(playControl()).toHaveAccessibleName('Starten')
    })

    it('keeps the aria-label of the app in both states', async () => {
      const { user } = await render(
        <AnimatedImageFixture playControlProps={{ 'aria-label': 'Hold the cat' }} />,
      )

      expect(playControl()).toHaveAccessibleName('Hold the cat')
      await user.click(playControl())
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName('Hold the cat')
    })

    it('is named by its own text and gets no aria-label', async () => {
      await render(<AnimatedImageFixture controlText="Freeze" />)
      await settle()

      expect(playControl()).not.toHaveAttribute('aria-label')
      expect(playControl()).toHaveAccessibleName('Freeze')
    })
  })

  it('names each of two PlayControls by its own text', async () => {
    const { user } = await render(
      <AnimatedImage.Root data-testid="root">
        <AnimatedImage.PlayControl />
        <AnimatedImage.PlayControl>Motion</AnimatedImage.PlayControl>
        <AnimatedImage.Image src={GIF} alt="" />
        <AnimatedImage.Still />
      </AnimatedImage.Root>,
    )
    await settle()
    const [icon, text] = Array.from(root().querySelectorAll('button'))
    expect(icon).toHaveAccessibleName(PAUSE)
    expect(text).not.toHaveAttribute('aria-label')

    await user.click(text)
    expect(icon).toHaveAccessibleName(PLAY)
    expect(text).toHaveAccessibleName('Motion')
  })

  describe('controlled', () => {
    it('follows the playing prop', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Controlled onPlayingChange={onPlayingChange} />)

      await user.click(byTestId('outside'))
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)
      expect(onPlayingChange).not.toHaveBeenCalled()

      await user.click(playControl())
      expect(values(onPlayingChange)).toEqual([true])
      expect(root()).toHaveAttribute('data-playing')
    })

    it('keeps playing when the app does not follow', async () => {
      const onPlayingChange = vi.fn()
      const { user } = await render(<Controlled frozen onPlayingChange={onPlayingChange} />)

      await user.click(playControl())
      expect(values(onPlayingChange)).toEqual([false])
      expect(root()).toHaveAttribute('data-playing')
    })

    it('does not stop when the change is canceled', async () => {
      const onPlayingChange = vi.fn((_: boolean, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<AnimatedImageFixture rootProps={{ onPlayingChange }} />)

      await user.click(playControl())
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
      expect(root()).toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PAUSE)
    })

    it('stops and plays through actionsRef and empties it on unmount', async () => {
      const actionsRef = { current: null as { play(): void; pause(): void } | null }
      const onPlayingChange = vi.fn()
      const { unmount } = await render(
        <AnimatedImageFixture rootProps={{ actionsRef, onPlayingChange }} />,
      )
      await settle()

      await perform(() => actionsRef.current!.pause())
      expect(root()).not.toHaveAttribute('data-playing')
      await perform(() => actionsRef.current!.play())
      expect(root()).toHaveAttribute('data-playing')
      expect(reasons(onPlayingChange)).toEqual(['imperative-action', 'imperative-action'])

      await act(async () => unmount())
      expect(actionsRef.current).toBe(null)
    })
  })

  describe('reduced motion', () => {
    it('starts stopped with no callback and still plays on a press', async () => {
      stubReducedMotion(true)
      const onPlayingChange = vi.fn()
      const { user } = await render(<AnimatedImageFixture rootProps={{ onPlayingChange }} />)

      await waitFor(() => expect(root()).toHaveAttribute('data-reduced-motion'))
      expect(root()).not.toHaveAttribute('data-playing')
      expect(playControl()).toHaveAccessibleName(PLAY)
      expect(onPlayingChange).not.toHaveBeenCalled()

      await user.click(playControl())
      expect(root()).toHaveAttribute('data-playing')
      expect(values(onPlayingChange)).toEqual([true])
    })

    it('asks a controlled Root to stop with reason initial', async () => {
      stubReducedMotion(true)
      const onPlayingChange = vi.fn()
      await render(<Controlled frozen onPlayingChange={onPlayingChange} />)
      await settle()

      expect(values(onPlayingChange)).toContain(false)
      expect(reasons(onPlayingChange)).toContain('initial')
      expect(root()).toHaveAttribute('data-playing')
    })

    it('stops when the setting turns on and starts nothing when it turns off', async () => {
      stubReducedMotion(false)
      const onPlayingChange = vi.fn()
      await render(<AnimatedImageFixture rootProps={{ onPlayingChange }} />)
      await settle()
      expect(root()).toHaveAttribute('data-playing')

      await setReducedMotion(true)
      expect(root()).not.toHaveAttribute('data-playing')
      expect(values(onPlayingChange)).toEqual([false])
      expect(reasons(onPlayingChange)).toEqual(['reduced-motion'])

      await setReducedMotion(false)
      expect(root()).not.toHaveAttribute('data-reduced-motion')
      expect(root()).not.toHaveAttribute('data-playing')
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('stillSrc', () => {
    const imageProps = { stillSrc: STILL, srcSet: `${OTHER} 2x`, sizes: '32px' }
    const read = () => ['src', 'srcset', 'sizes'].map((name) => image().getAttribute(name))

    it('needs no canvas', async () => {
      await render(
        <AnimatedImageFixture rootProps={{ defaultPlaying: false }} imageProps={imageProps} />,
      )
      await settle()

      expect(still()).toBe(null)
    })

    it('takes the place of the source set while stopped', async () => {
      const { user } = await render(<AnimatedImageFixture imageProps={imageProps} />)
      expect(read()).toEqual([GIF, `${OTHER} 2x`, '32px'])

      await user.click(playControl())
      expect(read()).toEqual([STILL, null, null])
      if (isJSDOM) {
        expect(image().style.opacity).toBe('0')
        fireEvent.load(image())
      }
      await waitFor(() => expect(image().style.opacity).toBe(''))

      await user.click(playControl())
      expect(read()).toEqual([GIF, `${OTHER} 2x`, '32px'])
    })

    it('has a reduced-motion source until the image is played again', async () => {
      const { user } = await render(<AnimatedImageFixture imageProps={{ stillSrc: STILL }} />)
      const source = sourceOf(image())!
      expect(source).toHaveAttribute('media', '(prefers-reduced-motion: reduce)')
      expect(source).toHaveAttribute('srcset', STILL)
      expect(source.nextElementSibling).toBe(image())

      await user.click(playControl())
      expect(sourceOf(image())).not.toBe(null)
      await user.click(playControl())
      expect(sourceOf(image())).toBe(null)
      expect(image()).toHaveAttribute('src', GIF)
    })

    it('loads the still and no source with defaultPlaying false', async () => {
      await render(
        <AnimatedImageFixture
          rootProps={{ defaultPlaying: false }}
          imageProps={{ stillSrc: STILL }}
        />,
      )

      expect(image()).toHaveAttribute('src', STILL)
      expect(sourceOf(image())).toBe(null)
    })

    it('keeps the source under reduced motion until a press', async () => {
      stubReducedMotion(true)
      const { user } = await render(<AnimatedImageFixture imageProps={{ stillSrc: STILL }} />)
      await realWait(20)
      expect(sourceOf(image())).not.toBe(null)

      await user.click(playControl())
      expect(sourceOf(image())).toBe(null)
      expect(image()).toHaveAttribute('src', GIF)
    })

    it('does not write src again when another prop changes', async () => {
      const { setProps } = await render(<AnimatedImageFixture />)
      const writes = vi.fn()
      const observer = new MutationObserver((records) => records.forEach(() => writes()))
      observer.observe(image(), { attributeFilter: ['src'] })

      await setProps({ imageProps: { alt: 'Another cat' } })
      await settle()
      expect(image()).toHaveAttribute('alt', 'Another cat')
      expect(writes).not.toHaveBeenCalled()
      observer.disconnect()
    })
  })

  describe('Still', () => {
    it('is hidden from assistive technology and shows the drawn frame while stopped', async () => {
      stubImage(true)
      const drawImage = stubCanvas()
      const { user } = await render(<AnimatedImageFixture />)
      await waitFor(() => expect(still()).not.toBe(null))
      expect(drawImage).not.toHaveBeenCalled()

      expect(still()!.tagName).toBe('CANVAS')
      expect(still()).toHaveAttribute('aria-hidden', 'true')
      expect(still()).not.toHaveAttribute('data-visible')
      expect(image().style.opacity).toBe('')

      await user.click(playControl())
      expect(drawImage).toHaveBeenCalled()
      expect(still()).toHaveAttribute('data-visible')
      expect(image().style.opacity).toBe('0')
      expect(image()).not.toHaveAttribute('aria-hidden')
      expect(image()).not.toHaveAttribute('hidden')

      await user.click(playControl())
      expect(still()).not.toHaveAttribute('data-visible')
      expect(image().style.opacity).toBe('')
    })

    it('draws a new source while stopped', async () => {
      stubImage(true)
      const drawImage = stubCanvas()
      const { setProps } = await render(
        <AnimatedImageFixture rootProps={{ defaultPlaying: false }} />,
      )
      await waitFor(() => expect(drawImage).toHaveBeenCalled())
      drawImage.mockClear()

      await setProps({ imageProps: { src: OTHER } })
      if (isJSDOM) {
        fireEvent.load(image())
      }
      await waitFor(() => expect(drawImage).toHaveBeenCalled())
      expect(root()).not.toHaveAttribute('data-playing')
      expect(still()).toHaveAttribute('data-visible')
    })

    it('is gone after a load error, and the image says so', async () => {
      await render(
        <AnimatedImageFixture rootProps={{ defaultPlaying: false }} imageProps={{ src: BROKEN }} />,
      )
      if (isJSDOM) {
        fireEvent.error(image())
      }

      await waitFor(() => expect(image()).toHaveAttribute('data-error'))
      expect(still()).toBe(null)
      expect(image().style.opacity).toBe('')
    })

    it('reports the loading status of the shown image', async () => {
      const onLoadingStatusChange = vi.fn()
      const { setProps } = await render(
        <AnimatedImageFixture imageProps={{ onLoadingStatusChange }} />,
      )
      if (isJSDOM) {
        fireEvent.load(image())
      }
      await waitFor(() => expect(onLoadingStatusChange).toHaveBeenLastCalledWith('loaded'))

      await setProps({ imageProps: { onLoadingStatusChange, src: BROKEN } })
      if (isJSDOM) {
        fireEvent.error(image())
      }
      await waitFor(() => expect(onLoadingStatusChange).toHaveBeenLastCalledWith('error'))
    })
  })

  describe.skipIf(isJSDOM)('the first frame on screen', () => {
    it.each([
      { name: 'GIF', src: GIF },
      { name: 'WebP', src: WEBP },
      { name: 'APNG', src: APNG },
    ])('is drawn for an animated $name that has moved on', async ({ src }) => {
      await render(<AnimatedImageFixture imageProps={{ src }} />)
      await waitFor(() => expect(image().complete).toBe(true))
      // The files turn blue after two seconds.
      await realWait(2500)

      await act(async () => playControl().click())
      expect(still()).toHaveAttribute('data-visible')
      expect(readPixel(still()!)).toEqual([255, 0, 0])
    })
  })

  describe('server rendering', () => {
    it.each([
      { name: 'playing', rootProps: {}, src: GIF, source: true },
      { name: 'stopped', rootProps: { defaultPlaying: false }, src: STILL, source: false },
    ])(
      'renders the $name markup with stillSrc and hydrates it',
      async ({ rootProps, src, source }) => {
        const consoleError = vi.spyOn(console, 'error')
        const { container, hydrate } = await renderToString(
          <AnimatedImageFixture rootProps={rootProps} imageProps={{ stillSrc: STILL }} />,
        )
        const img = () => container.querySelector('img') as HTMLImageElement

        expect(img()).toHaveAttribute('src', src)
        expect(container.querySelector('source') !== null).toBe(source)
        expect(container.querySelector('canvas')).toBe(null)

        await act(async () => {
          await hydrate()
        })
        await settle()
        expect(img()).toHaveAttribute('src', src)
        expect(container.querySelector('[aria-describedby]')).toHaveAccessibleName(
          rootProps.defaultPlaying === false ? PLAY : PAUSE,
        )
        expect(consoleError).not.toHaveBeenCalled()
      },
    )

    it('renders the animated image and no canvas without stillSrc', async () => {
      const { container } = await renderToString(
        <AnimatedImage.Root>
          <AnimatedImage.PlayControl />
          <AnimatedImage.Image src={GIF} alt="" />
          <AnimatedImage.Still />
        </AnimatedImage.Root>,
      )

      expect(container.querySelector('img')).toHaveAttribute('src', GIF)
      expect(container.querySelector('picture, source, canvas')).toBe(null)
      expect(container.querySelector('button')).toHaveAttribute('aria-label', PAUSE)
    })
  })
})
