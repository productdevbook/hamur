import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import type { VNode } from 'vue'
import { DirectionProvider } from '../../src/direction-provider'
import { act, isJSDOM, render as defaultRender, screen, waitFor } from './helpers'

/** Vue port of tests/ui-upstream/react/test/waitForPositioned.ts. */
export async function waitForPositioned(positioner: HTMLElement) {
  await waitFor(() => {
    expect(positioner.style.opacity).not.toBe('0')
  })
  await waitFor(() => {
    expect(positioner).toBeVisible()
  })
}

type Side = string
type Align = string
type OffsetFunction = (data: {
  side: any
  align: any
  anchor: { width: number; height: number }
  positioner: { width: number; height: number }
}) => number
type CollisionAvoidance = Record<string, unknown>

// The anchor sits at the viewport origin and the popup is centered below it, so the positioner
// starts at x = (anchorWidth - popupWidth) / 2 and y = anchorHeight.
const anchorWidth = 72
const anchorHeight = 36
const popupWidth = 52
const popupHeight = 24
const baselineX = (anchorWidth - popupWidth) / 2
const baselineY = anchorHeight

const triggerStyle = {
  width: `${anchorWidth}px`,
  height: `${anchorHeight}px`,
  boxSizing: 'border-box',
}
const popupStyle = { width: `${popupWidth}px`, height: `${popupHeight}px` }

const offsetCases = [
  {
    prop: 'sideOffset',
    numberPosition: (offset: number) => ({ x: baselineX, y: baselineY + offset }),
    offsetFunction: ((data) => data.positioner.width + data.anchor.width) as OffsetFunction,
    functionPosition: { x: baselineX, y: baselineY + popupWidth + anchorWidth },
  },
  {
    prop: 'alignOffset',
    numberPosition: (offset: number) => ({ x: baselineX + offset, y: baselineY }),
    offsetFunction: ((data) => data.positioner.width) as OffsetFunction,
    functionPosition: { x: baselineX + popupWidth, y: baselineY },
  },
] as const

const callbackDataCases: Array<{
  description: string
  positioner: Pick<PositionerTestProps, 'side' | 'align'>
  key: 'side' | 'align'
  direction: 'ltr' | 'rtl'
  expected: string
}> = [
  {
    description: 'the latest side after a flip',
    positioner: { side: 'left' },
    key: 'side',
    direction: 'ltr',
    expected: 'right',
  },
  {
    description: 'the latest align after a flip',
    positioner: { side: 'right', align: 'start' },
    key: 'align',
    direction: 'ltr',
    expected: 'end',
  },
  {
    description: 'the logical side after a flip',
    positioner: { side: 'inline-start' },
    key: 'side',
    direction: 'ltr',
    expected: 'inline-end',
  },
  {
    description: 'the logical side in RTL mode',
    positioner: { side: 'inline-start' },
    key: 'side',
    direction: 'rtl',
    expected: 'inline-start',
  },
]

/**
 * Vue port of tests/ui-upstream/react/test/positionerConformanceTests.tsx.
 *
 * Tests the anchor positioning behavior that every `*.Positioner` part shares through
 * `useAnchorPositioning`. All cases need real layout, so they run in the browser only.
 *
 * Differences from the React suite: `render` takes a factory returning vnodes (Vue helpers
 * `render`), and `createComponent` returns a vnode.
 */
export function positionerConformanceTests(config: PositionerTestConfig) {
  const {
    render = defaultRender,
    createComponent,
    viewport: hasViewport = false,
    defaultSide = 'bottom',
    defaultCollisionAvoidance = 'dropdown',
    stableState = true,
  } = config

  function prepareComponent(options: {
    positioner?: Partial<PositionerTestProps>
    popup?: { style?: Record<string, unknown> }
    open?: boolean
    viewport?: boolean
  }) {
    return createComponent({
      root: { open: options.open ?? true },
      trigger: { style: triggerStyle },
      positioner: { 'data-testid': 'positioner', ...options.positioner },
      popup: { style: options.popup?.style ?? popupStyle },
      viewport: options.viewport ?? false,
    })
  }

  describe.skipIf(isJSDOM)('Positioner conformance', () => {
    describe.each(offsetCases)(
      'prop: $prop',
      ({ prop, numberPosition, offsetFunction, functionPosition }) => {
        it('offsets the positioner when a number is specified', async () => {
          const offset = 7
          await render(() => prepareComponent({ positioner: { [prop]: offset } }))

          const positioner = screen.getByTestId('positioner')
          const { x, y } = numberPosition(offset)
          expect(positioner.style.transform).toBe(`translate(${x}px, ${y}px)`)
          expect(positioner.getBoundingClientRect()).toMatchObject({ x, y })
        })

        it('offsets the positioner when a function is specified', async () => {
          await render(() => prepareComponent({ positioner: { [prop]: offsetFunction } }))

          const positioner = screen.getByTestId('positioner')
          const { x, y } = functionPosition
          expect(positioner.style.transform).toBe(`translate(${x}px, ${y}px)`)
          expect(positioner.getBoundingClientRect()).toMatchObject({ x, y })
        })

        it.each(callbackDataCases)(
          'reads $description inside the function',
          async ({ positioner, key, direction, expected }) => {
            let value = 'none'
            const createElement = () =>
              prepareComponent({
                positioner: {
                  ...positioner,
                  [prop]: ((data) => {
                    value = data[key]
                    return 0
                  }) satisfies OffsetFunction,
                },
              })

            await render(() => h(DirectionProvider, { direction }, () => createElement()))

            expect(value).toBe(expected)
            expect(screen.getByTestId('positioner')).toHaveAttribute(`data-${key}`, expected)
          },
        )
      },
    )

    // https://github.com/mui/base-ui/issues/5131
    it('rests exactly at collisionPadding from the colliding edge', async () => {
      const collisionPadding = 12
      const open = ref(false)

      const App = defineComponent({
        setup() {
          return () =>
            // Anchor pinned near the bottom so the bottom-side popup flips to the top and
            // collides with the top viewport edge.
            h('div', { style: { position: 'fixed', bottom: '8px', left: '16px' } }, [
              prepareComponent({
                open: open.value,
                positioner: {
                  side: 'bottom',
                  sideOffset: 8,
                  collisionPadding,
                  collisionAvoidance: { fallbackAxisSide: 'none' },
                },
                popup: {
                  style: { width: '200px', height: '1000px', maxHeight: 'var(--available-height)' },
                },
              }),
            ])
        },
      })

      await render(() => h(App))
      await act(async () => {
        open.value = true
      })

      const positioner = screen.getByTestId('positioner')
      await waitFor(() => {
        expect(positioner).toHaveAttribute('data-side', 'top')
      })

      // The preferred-side bias used by flip() must not leak into the resting position:
      // the popup should sit exactly `collisionPadding` away from the top edge, not +1px.
      await waitFor(() => {
        expect(Math.round(positioner.getBoundingClientRect().top)).toBe(collisionPadding)
      })
    })

    it('places the popup on the default side when it fits', async () => {
      await render(() =>
        h('div', { style: { position: 'fixed', top: '200px', left: '200px' } }, [
          prepareComponent({}),
        ]),
      )

      expect(screen.getByTestId('positioner')).toHaveAttribute('data-side', defaultSide)
    })

    describe('prop: collisionAvoidance', () => {
      // The popup fits neither above nor below the anchor, but fits beside it, so only a fallback to
      // the perpendicular axis moves it to the side.
      function prepareTallPopup(collisionAvoidance?: CollisionAvoidance) {
        return h('div', { style: { position: 'fixed', top: '50%', left: '16px' } }, [
          prepareComponent({
            positioner: { side: 'bottom', collisionAvoidance },
            popup: { style: { width: `${popupWidth}px`, height: '75vh' } },
          }),
        ])
      }

      const collisionDefaults = {
        popup: { collisionAvoidance: { fallbackAxisSide: 'end' }, side: /^right$/ },
        dropdown: { collisionAvoidance: { fallbackAxisSide: 'none' }, side: /^(top|bottom)$/ },
      } as const

      it(`uses the ${defaultCollisionAvoidance} default when the prop is not set`, async () => {
        await render(() => prepareTallPopup())

        const positioner = screen.getByTestId('positioner')
        await waitForPositioned(positioner)
        expect(positioner.getAttribute('data-side')).toMatch(
          collisionDefaults[defaultCollisionAvoidance].side,
        )
      })

      it('uses the prop over the default', async () => {
        const other =
          collisionDefaults[defaultCollisionAvoidance === 'popup' ? 'dropdown' : 'popup']
        await render(() => prepareTallPopup(other.collisionAvoidance))

        const positioner = screen.getByTestId('positioner')
        await waitForPositioned(positioner)
        expect(positioner.getAttribute('data-side')).toMatch(other.side)
      })
    })

    it.skipIf(!stableState)(
      'passes the same state object while nothing it holds changes',
      async () => {
        const states: unknown[] = []

        const { setProps } = await render<{ color: string }>(
          (props) =>
            prepareComponent({
              positioner: {
                render: (props: any, state: unknown) => {
                  states.push(state)
                  return h('div', props)
                },
              },
              popup: { style: { ...popupStyle, color: props.color } },
            }),
          { color: 'red' },
        )
        const stateBefore = states.at(-1)
        const renderCountBefore = states.length

        await setProps({ color: 'blue' })

        expect(states.length).toBeGreaterThan(renderCountBefore)
        expect(states.at(-1)).toBe(stateBefore)
      },
    )

    it('uses transform positioning without Viewport', async () => {
      await render(() => prepareComponent({}))

      const positioner = screen.getByTestId('positioner')
      await waitFor(() => {
        expect(positioner.style.transform).toBe(`translate(${baselineX}px, ${baselineY}px)`)
      })
    })

    if (hasViewport) {
      it('uses top/left positioning with Viewport', async () => {
        await render(() => prepareComponent({ viewport: true }))

        const positioner = screen.getByTestId('positioner')
        await waitForPositioned(positioner)
        expect(positioner.style.transform).toBe('')
        // A pass can measure the popup before it has a size, so wait for the final coordinates.
        await waitFor(() => {
          expect(positioner.style.left).toBe(`${baselineX}px`)
        })
        await waitFor(() => {
          expect(positioner.style.top).toBe(`${baselineY}px`)
        })
      })

      it('updates positioning when Viewport mounts and unmounts', async () => {
        const App = defineComponent({
          setup() {
            const showViewport = ref(false)

            return () => [
              prepareComponent({ viewport: showViewport.value }),
              // Rendered after the anchor to keep the anchor at the viewport origin.
              h(
                'button',
                { type: 'button', onClick: () => (showViewport.value = !showViewport.value) },
                'Toggle Viewport',
              ),
            ]
          },
        })

        const { user } = await render(() => h(App))
        const positioner = screen.getByTestId('positioner')
        const toggle = screen.getByRole('button', { name: 'Toggle Viewport' })

        expect(positioner.style.transform).toBe(`translate(${baselineX}px, ${baselineY}px)`)

        await user.click(toggle)
        await waitFor(() => {
          expect(positioner.style.transform).toBe('')
        })
        await waitFor(() => {
          expect(positioner.style.top).toBe(`${baselineY}px`)
        })

        await user.click(toggle)
        await waitFor(() => {
          expect(positioner.style.transform).toBe(`translate(${baselineX}px, ${baselineY}px)`)
        })
      })
    }
  })
}

export interface PositionerTestProps {
  'data-testid': string
  side?: Side
  align?: Align
  sideOffset?: number | OffsetFunction
  alignOffset?: number | OffsetFunction
  collisionPadding?: number
  collisionAvoidance?: CollisionAvoidance | undefined
  render?: (props: any, state: unknown) => VNode
}

export interface PositionerTestComponentProps {
  /** Props to spread on the Root part. */
  root: { open: boolean }
  /** Props to spread on the element the positioner is anchored to. */
  trigger: { style: Record<string, unknown> }
  /** Props to spread on the Positioner part. */
  positioner: PositionerTestProps
  /** Props to spread on the Popup part. */
  popup: { style: Record<string, unknown> }
  /** Whether to wrap the popup content in the component's Viewport part. */
  viewport: boolean
}

export interface PositionerTestConfig {
  /** Render function from `./helpers` (a factory returning vnodes). */
  render?: typeof defaultRender
  /**
   * Returns an open popup whose Positioner is anchored to an element at the viewport origin.
   * Its parameters contain props to be spread on the component's parts.
   */
  createComponent: (props: PositionerTestComponentProps) => VNode
  /**
   * Whether the component has a Viewport part, which switches the positioner to top/left
   * positioning.
   * @default false
   */
  viewport?: boolean
  /**
   * The side the Positioner places the popup on when `side` isn't set.
   * @default 'bottom'
   */
  defaultSide?: Side
  /**
   * The `collisionAvoidance` default the Positioner uses: `'popup'` falls back to the
   * perpendicular axis when neither side fits, `'dropdown'` doesn't.
   * @default 'dropdown'
   */
  defaultCollisionAvoidance?: 'popup' | 'dropdown'
  /**
   * Whether the Positioner passes the same state object to `render` while nothing in it changes.
   * @default true
   */
  stableState?: boolean
}
