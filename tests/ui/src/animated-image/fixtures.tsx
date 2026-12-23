import * as React from 'react'
import * as AnimatedImageModule from '@base-ui/react/animated-image'
import { vi } from 'vitest'
import { screen } from '@mui/internal-test-utils'

export { setReducedMotion, stubReducedMotion } from '../neutral/media'
export { perform, realWait, reasons, settle, values } from '../neutral/timing'

export const AnimatedImage = AnimatedImageModule.AnimatedImage
export const ported = AnimatedImage != null

const fixture = (name: string) =>
  new URL(`../../../../packages/ui-dom/test/fixtures/animated-image/${name}`, import.meta.url).href

// The animated files are red for two seconds, then blue for a minute; the still is red.
export const GIF = fixture('animated.gif')
export const WEBP = fixture('animated.webp')
export const APNG = fixture('animated.png')
export const STILL = fixture('still.gif')
export const OTHER = `${GIF}?other`
export const BROKEN = 'data:image/gif;base64,AAAA'

export const PAUSE = 'Stop animation'
export const PLAY = 'Play animation'

export interface FixtureProps {
  rootProps?: Record<string, any>
  playControlProps?: Record<string, any>
  imageProps?: Record<string, any>
  controlText?: string
  still?: boolean
}

export function AnimatedImageFixture(props: FixtureProps) {
  const {
    rootProps = {},
    playControlProps = {},
    imageProps = {},
    controlText,
    still = true,
  } = props
  return (
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <AnimatedImage.Root
        data-testid="root"
        {...rootProps}
        style={{ position: 'relative', width: '32px', height: '32px', ...rootProps.style }}
      >
        <AnimatedImage.PlayControl data-testid="play-control" {...playControlProps}>
          {controlText ?? (
            <svg data-testid="icon" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
              <path d="M0 0L10 10" />
            </svg>
          )}
        </AnimatedImage.PlayControl>
        <AnimatedImage.Image
          data-testid="image"
          alt="A cat on a keyboard"
          width={32}
          height={32}
          src={GIF}
          {...imageProps}
        />
        {still ? <AnimatedImage.Still /> : null}
      </AnimatedImage.Root>
    </div>
  )
}

export function Controlled(
  props: FixtureProps & {
    frozen?: boolean
    onPlayingChange?: (playing: boolean, details: any) => void
  },
) {
  const { frozen = false, onPlayingChange, ...rest } = props
  const [playing, setPlaying] = React.useState(true)
  return (
    <div>
      <button type="button" data-testid="outside" onClick={() => setPlaying((value) => !value)}>
        Toggle outside
      </button>
      <AnimatedImageFixture
        {...rest}
        rootProps={{
          playing,
          onPlayingChange: (next: boolean, details: any) => {
            onPlayingChange?.(next, details)
            if (!frozen) {
              setPlaying(next)
            }
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export const byTestId = (id: string) => screen.getByTestId(id)
export const root = () => byTestId('root')
// Read from the DOM: an adapter may put a test id on an element around the native one.
export const playControl = () => root().querySelector('button') as HTMLButtonElement
export const image = () => root().querySelector('img') as HTMLImageElement
export const still = () => root().querySelector('canvas')
export const sourceOf = (element: Element) =>
  element.closest('picture')?.querySelector('source') ?? null

/** An `img` that reports itself loaded, or not, without a network: jsdom loads nothing. */
export function stubImage(complete: boolean, width = 40) {
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(complete)
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(complete ? width : 0)
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(
    complete ? width / 2 : 0,
  )
}

export function stubCanvas() {
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never)
  return drawImage
}

export function readPixel(source: CanvasImageSource) {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d')!
  context.drawImage(source, 0, 0, 1, 1)
  return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3)
}
