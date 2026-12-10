import * as React from 'react'
import * as MarqueeModule from '@base-ui/react/marquee'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover } from '@base-ui/react/popover'
import { expect } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { cssVariable, frames, nextFrame } from '../neutral/timing'

export { setReducedMotion, stubReducedMotion } from '../neutral/media'
export { clickLands } from '../neutral/click'
export {
  cssVariable,
  frames,
  nextFrame,
  perform,
  realWait,
  reasons,
  settle,
  tick,
  useWarningClock,
  values,
} from '../neutral/timing'

export const Marquee = MarqueeModule.Marquee
export const ported = Marquee != null

export type MarqueeOrientation = 'horizontal' | 'vertical'

export interface MarqueeRootActions {
  play(): void
  pause(): void
  restart(): void
}

export type ActionsRef = { current: MarqueeRootActions | null }

export const ITEM = 60
export const GAP = 24
export const VIEWPORT = 400
export const VERTICAL_ITEM = 40
export const VERTICAL_VIEWPORT = 300
export const SPEED = 50

export const contentSize = (count: number, item = ITEM, gap = GAP) =>
  count * item + Math.max(0, count - 1) * gap
export const pitch = (count: number, item = ITEM, gap = GAP) => contentSize(count, item, gap) + gap

export const BASIC_PITCH = pitch(4)

export interface MarqueeProps {
  rootProps?: Record<string, any>
  playControlProps?: Record<string, any>
  viewportProps?: Record<string, any>
  contentProps?: Record<string, any>
  control?: 'before' | 'after' | false
  controlText?: string
  count?: number
  itemSize?: number
  gap?: number
  viewportSize?: number
  sizeless?: boolean
  firstTabIndex?: number
  extraButton?: boolean
  ids?: boolean
  suffix?: string
}

export function MarqueeFixture(props: MarqueeProps) {
  const {
    rootProps = {},
    playControlProps = {},
    viewportProps = {},
    contentProps = {},
    control = 'before',
    controlText,
    count = 4,
    gap = GAP,
    sizeless = false,
    firstTabIndex,
    extraButton = false,
    ids = false,
    suffix = '',
  } = props
  const vertical = rootProps.orientation === 'vertical'
  const itemSize = props.itemSize ?? (vertical ? VERTICAL_ITEM : ITEM)
  const viewportSize = props.viewportSize ?? (vertical ? VERTICAL_VIEWPORT : VIEWPORT)
  const viewportStyle = vertical
    ? { width: '200px', gap: `${gap}px`, ...(sizeless ? {} : { height: `${viewportSize}px` }) }
    : { width: `${viewportSize}px`, height: '30px', gap: `${gap}px` }
  const listStyle = {
    display: 'flex',
    flexDirection: vertical ? 'column' : 'row',
    gap: `${gap}px`,
    margin: '0px',
    padding: '0px',
    listStyle: 'none',
  }
  const itemStyle = vertical
    ? { flex: 'none', height: `${itemSize}px`, width: '200px' }
    : { flex: 'none', width: `${itemSize}px`, height: '30px' }
  const playControl = control ? (
    <Marquee.PlayControl data-testid={`play-control${suffix}`} {...playControlProps}>
      {controlText ?? (
        <svg data-testid={`icon${suffix}`} viewBox="0 0 10 10" width="10" height="10">
          <path d="M0 0L10 10" />
        </svg>
      )}
    </Marquee.PlayControl>
  ) : null
  return (
    <div>
      <h2 id={`partners${suffix}`}>Partners</h2>
      <button type="button" data-testid={`before${suffix}`}>
        before
      </button>
      <Marquee.Root
        aria-labelledby={`partners${suffix}`}
        data-testid={`root${suffix}`}
        {...rootProps}
      >
        {control === 'before' ? playControl : null}
        <Marquee.Viewport
          data-testid={`viewport${suffix}`}
          {...viewportProps}
          style={{ ...viewportStyle, ...viewportProps.style }}
        >
          <Marquee.Content
            render={<ul />}
            {...contentProps}
            style={{ ...listStyle, ...contentProps.style }}
          >
            {Array.from({ length: count }, (_, index) => (
              <li key={index} style={itemStyle}>
                {ids && index === 0 ? (
                  <a href={`#partner-${index + 1}`} aria-labelledby={`partner-name${suffix}`}>
                    <span id={`partner-name${suffix}`}>Acme</span>
                  </a>
                ) : (
                  <a
                    href={`#partner-${index + 1}`}
                    tabIndex={index === 0 ? firstTabIndex : undefined}
                    style={{ display: 'block', height: '100%' }}
                  >
                    Partner {index + 1}
                  </a>
                )}
                {extraButton && index === 0 ? <button type="button">More</button> : null}
              </li>
            ))}
          </Marquee.Content>
        </Marquee.Viewport>
        {control === 'after' ? playControl : null}
      </Marquee.Root>
      <button type="button" data-testid={`after${suffix}`}>
        after
      </button>
    </div>
  )
}

export function Basic(props: MarqueeProps) {
  return <MarqueeFixture {...props} />
}

export function NoControl(props: MarqueeProps) {
  return <MarqueeFixture control={false} {...props} />
}

export function ControlAfter(props: MarqueeProps) {
  return <MarqueeFixture control="after" {...props} />
}

export function Controlled(
  props: MarqueeProps & {
    initial?: boolean
    frozen?: boolean
    onPlayingChange?: (playing: boolean, details: any) => void
  },
) {
  const { initial = true, frozen = false, onPlayingChange, ...rest } = props
  const [playing, setPlaying] = React.useState(initial)
  return (
    <div>
      <button
        type="button"
        data-testid="toggle-outside"
        onClick={() => setPlaying((current: boolean) => !current)}
      >
        Toggle outside
      </button>
      <MarqueeFixture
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

export function Reverse(props: MarqueeProps) {
  return <MarqueeFixture {...props} rootProps={{ reverse: true, ...props.rootProps }} />
}

export function Vertical(props: MarqueeProps) {
  return <MarqueeFixture {...props} rootProps={{ orientation: 'vertical', ...props.rootProps }} />
}

export function VerticalNoSize(props: MarqueeProps) {
  return <Vertical sizeless {...props} />
}

export function Rtl(props: MarqueeProps) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl">
        <MarqueeFixture {...props} />
      </div>
    </DirectionProvider>
  )
}

export function Finite(props: MarqueeProps) {
  return <MarqueeFixture {...props} rootProps={{ loopCount: 2, speed: 1000, ...props.rootProps }} />
}

export function FitsOverflowOnly(props: MarqueeProps) {
  return (
    <MarqueeFixture count={2} {...props} rootProps={{ overflowOnly: true, ...props.rootProps }} />
  )
}

export function OverflowsOverflowOnly(props: MarqueeProps) {
  return (
    <MarqueeFixture count={8} {...props} rootProps={{ overflowOnly: true, ...props.rootProps }} />
  )
}

export function Wide(props: MarqueeProps) {
  return <MarqueeFixture count={8} {...props} />
}

export function Tiny(props: MarqueeProps) {
  return <MarqueeFixture count={1} itemSize={2} gap={0} {...props} />
}

export function WithIds(props: MarqueeProps) {
  return <MarqueeFixture ids {...props} />
}

export function InsideInert(props: MarqueeProps) {
  return (
    <div data-testid="inert-wrapper" inert>
      <MarqueeFixture {...props} />
    </div>
  )
}

export function Actions(props: MarqueeProps & { actionsRef: ActionsRef }) {
  const { actionsRef, ...rest } = props
  return <MarqueeFixture {...rest} rootProps={{ actionsRef, ...rest.rootProps }} />
}

export function InPopover(props: MarqueeProps & { onOpenChange?: (open: boolean) => void }) {
  const { onOpenChange, ...rest } = props
  return (
    <Popover.Root defaultOpen onOpenChange={onOpenChange}>
      <Popover.Trigger data-testid="popover-trigger">Partners</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popover">
            <MarqueeFixture {...rest} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

export const GERMAN_LABELS = { pause: 'Laufband anhalten', play: 'Laufband starten' }

export function Labels(props: MarqueeProps) {
  return <MarqueeFixture {...props} rootProps={{ labels: GERMAN_LABELS, ...props.rootProps }} />
}

export function Two(props: { first?: Record<string, any>; second?: Record<string, any> }) {
  return (
    <div>
      <MarqueeFixture rootProps={props.first} />
      <MarqueeFixture suffix="-2" rootProps={props.second} />
    </div>
  )
}

export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const playControl = (suffix = '') =>
  screen.getByTestId(`play-control${suffix}`) as HTMLButtonElement
export const viewport = (suffix = '') => screen.getByTestId(`viewport${suffix}`)
export const byTestId = (testId: string) => screen.getByTestId(testId)
export const contents = (suffix = '') =>
  Array.from(viewport(suffix).children).filter((element) =>
    element.hasAttribute('data-index'),
  ) as HTMLElement[]
export const original = (suffix = '') =>
  viewport(suffix).querySelector<HTMLElement>(':scope > [data-index="0"]')!
export const copies = (suffix = '') =>
  Array.from(viewport(suffix).querySelectorAll<HTMLElement>(':scope > [data-copy]'))
export const links = (element: HTMLElement) =>
  Array.from(element.querySelectorAll<HTMLAnchorElement>('a'))
export const parts = (suffix = '') => [
  root(suffix),
  playControl(suffix),
  viewport(suffix),
  original(suffix),
]

export async function press(target: HTMLElement) {
  await act(async () => {
    await fireEvent.click(target)
  })
}

export const animationOf = (element: HTMLElement) => element.getAnimations()[0] as CSSAnimation

const isMoving = (suffix: string) => {
  const element = viewport(suffix).querySelector<HTMLElement>(':scope > [data-index="0"]')
  return element != null && element.style.animationName === 'base-ui-marquee'
}

export async function untilMeasured(suffix = '') {
  for (let frame = 0; frame < 60 && !isMoving(suffix); frame += 1) {
    await nextFrame()
  }
  expect(original(suffix).style.animationName).toBe('base-ui-marquee')
  await frames(2)
}

export async function untilCopies(count: number, suffix = '') {
  for (let frame = 0; frame < 60 && copies(suffix).length !== count; frame += 1) {
    await nextFrame()
  }
  expect(copies(suffix)).toHaveLength(count)
  await frames(2)
}

export function drawnOffset(element: HTMLElement, vertical = false, suffix = '') {
  const box = element.getBoundingClientRect()
  const frame = viewport(suffix).getBoundingClientRect()
  return vertical ? box.top - frame.top : box.left - frame.left
}

export function currentTimes(suffix = '') {
  return contents(suffix).map((element) => Number(animationOf(element).currentTime))
}

export function seek(time: number, suffix = '') {
  for (const element of contents(suffix)) {
    animationOf(element).currentTime = time
  }
}

export function durationSeconds(suffix = '') {
  return Number.parseFloat(cssVariable(viewport(suffix), '--marquee-duration'))
}

export async function holdWithMouse(element: HTMLElement) {
  await act(async () => {
    await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
    await fireEvent.mouseEnter(element)
  })
}

export async function releaseMouse(element: HTMLElement) {
  await act(async () => {
    await fireEvent.pointerLeave(element, { pointerType: 'mouse' })
    await fireEvent.mouseLeave(element)
  })
}
