import { describe, expect, it } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  Box,
  TourDemo,
  backdrop,
  byId,
  closeButton,
  cssRadii,
  expectRectClose,
  grown,
  hole,
  openTour,
  popup,
  positioner,
  settle,
} from './fixtures'

const one = (target: any, fields: Record<string, any> = {}) => [
  { id: 'one', target, ...fields },
  { id: 'two', target: '#second', ...fields },
]

function Scene(props: { style?: Record<string, string>; extra?: any }) {
  return (
    <div data-testid="scene">
      <Box id="box" style={props.style} />
      <Box id="second" style={{ left: '400px', top: '400px' }} />
      {props.extra}
    </div>
  )
}

const center = (element: Element) => {
  const rect = element.getBoundingClientRect()
  return [rect.left + rect.width / 2, rect.top + rect.height / 2] as const
}

const tabFromClose = async (user: any) => {
  await act(async () => closeButton().focus())
  await user.tab()
}

async function waitForHole(expected: { x: number; y: number; width: number; height: number }) {
  await waitFor(() => {
    expect(hole(backdrop()).width).toBeCloseTo(expected.width, 0)
  })
  expectRectClose(hole(backdrop()), expected)
}

/**
 * The cut-out in a real layout: the hole's rectangle and padding, the radius in each form, the
 * pointer through the hole and on the dim layer, zero-size and hidden targets, and a transformed
 * target. Chromium only: jsdom measures every element as 0 by 0. Decisions 16, 24, 26 to 29, "Spotlight
 * and cut-out", and Chromium groups 1, 2, 3, 6 and 7 of the Neutral test suite in
 * `docs/design/log/tour.md`.
 */
describe.skipIf(isJSDOM)('Tour spotlight geometry', () => {
  const { render } = createRenderer()

  describe('the hole', () => {
    it("cuts out the target's box grown by the default padding, in the variables, the Spotlight and the clip-path", async () => {
      const { user } = await render(<TourDemo steps={one('#box')} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      const expected = grown(byId('box'), 8)
      await waitForHole(expected)
      expectRectClose(hole(screen.getByTestId('spotlight')), expected)
      const spotlight = screen.getByTestId('spotlight').getBoundingClientRect()
      expectRectClose(
        { x: spotlight.left, y: spotlight.top, width: spotlight.width, height: spotlight.height },
        expected,
      )
      const clipPath = getComputedStyle(backdrop()).clipPath
      expect(clipPath).toContain('path(')
      expect(clipPath).toContain('evenodd')
    })

    it("uses the Root's spotlightPadding", async () => {
      const { user } = await render(
        <TourDemo steps={one('#box')} scene={<Scene />} rootProps={{ spotlightPadding: 4 }} />,
      )
      await openTour(user, '1 of 2')
      await waitForHole(grown(byId('box'), 4))
    })

    it("uses a step's spotlightPadding over the Root's", async () => {
      const { user } = await render(
        <TourDemo
          steps={one('#box', { spotlightPadding: 16 })}
          scene={<Scene />}
          rootProps={{ spotlightPadding: 4 }}
        />,
      )
      await openTour(user, '1 of 2')
      await waitForHole(grown(byId('box'), 16))
    })

    it("cuts out a separate spotlight element's box instead of the target's", async () => {
      const { user } = await render(
        <TourDemo
          steps={one('#box', { spotlight: '#wrap' })}
          scene={
            <Scene
              extra={<Box id="wrap" style={{ left: '40px', top: '300px', width: '220px' }} />}
            />
          }
        />,
      )
      await openTour(user, '1 of 2')
      await waitForHole(grown(byId('wrap'), 8))
    })

    it('clamps the hole to the viewport', async () => {
      const { user } = await render(
        <TourDemo steps={one('#box')} scene={<Scene style={{ left: '-50px' }} />} />,
      )
      await openTour(user, '1 of 2')
      await waitForHole({ x: 0, y: 142, width: 58, height: 56 })
    })
  })

  describe('radius', () => {
    it.each([
      {
        name: "'auto' from a px radius",
        style: { borderRadius: '6px' },
        rootProps: {},
        fields: {},
        radii: [14, 14, 14, 14],
      },
      {
        name: "'auto' from a percentage radius",
        style: { width: '200px', height: '100px', borderRadius: '10%' },
        rootProps: {},
        fields: {},
        radii: [28, 28, 28, 28],
      },
      {
        name: "'auto' from four different corners",
        style: { borderRadius: '2px 4px 6px 8px' },
        rootProps: {},
        fields: {},
        radii: [10, 12, 14, 16],
      },
      {
        name: 'a number',
        style: { borderRadius: '6px' },
        rootProps: { spotlightRadius: 5 },
        fields: {},
        radii: [5, 5, 5, 5],
      },
      {
        name: 'a corners object with the omitted corners at 0',
        style: {},
        rootProps: { spotlightRadius: { topLeft: 4, bottomRight: 9 } },
        fields: {},
        radii: [4, 0, 9, 0],
      },
      {
        name: "a step's spotlightRadius over the Root's",
        style: {},
        rootProps: { spotlightRadius: 5 },
        fields: { spotlightRadius: 11 },
        radii: [11, 11, 11, 11],
      },
      {
        name: 'a radius clamped to half the smaller side of the hole',
        style: {},
        rootProps: { spotlightRadius: 100 },
        fields: {},
        radii: [28, 28, 28, 28],
      },
    ])(
      'writes $name to --spotlight-radius and the Spotlight',
      async ({ style, rootProps, fields, radii }) => {
        const { user } = await render(
          <TourDemo
            steps={one('#box', fields)}
            scene={<Scene style={style} />}
            rootProps={rootProps}
          />,
        )
        await openTour(user, '1 of 2')
        await waitFor(() => {
          expect(cssRadii(backdrop())).toEqual(radii)
        })
        const spotlight = getComputedStyle(screen.getByTestId('spotlight'))
        expect(parseFloat(spotlight.borderTopLeftRadius)).toBeCloseTo(radii[0], 0)
        expect(parseFloat(spotlight.borderTopRightRadius)).toBeCloseTo(radii[1], 0)
        expect(parseFloat(spotlight.borderBottomRightRadius)).toBeCloseTo(radii[2], 0)
        expect(parseFloat(spotlight.borderBottomLeftRadius)).toBeCloseTo(radii[3], 0)
      },
    )

    it("reads radius 0 for a virtual target with 'auto'", async () => {
      const virtual = {
        getBoundingClientRect: () => DOMRect.fromRect({ x: 300, y: 200, width: 50, height: 20 }),
      }
      const { user } = await render(<TourDemo steps={one(virtual)} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(hole(backdrop()).x).toBeCloseTo(292, 0)
      })
      expect(cssRadii(backdrop())).toEqual([8, 8, 8, 8])
    })
  })

  describe('pointer', () => {
    it('lets the pointer reach the target through the hole and keeps it off the page outside it with modal true', async () => {
      const { user } = await render(<TourDemo steps={one('#box')} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      await waitForHole(grown(byId('box'), 8))
      expect(document.elementFromPoint(...center(byId('box')))).toBe(byId('box'))
      const outside = document.elementFromPoint(...center(byId('second')))
      expect(outside).not.toBe(byId('second'))
      expect(screen.getByTestId('scene').contains(outside)).toBe(false)
    })

    it('lets the pointer reach the page outside the hole with modal false and no Backdrop', async () => {
      const { user } = await render(
        <TourDemo
          steps={one('#box', { backdrop: false })}
          scene={<Scene extra={<Box id="reach" style={{ left: '250px', top: '500px' }} />} />}
          rootProps={{ modal: false }}
        />,
      )
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(hole(screen.getByTestId('spotlight')).width).toBeGreaterThan(0)
      })
      expect(document.elementFromPoint(...center(byId('reach')))).toBe(byId('reach'))
    })

    it.each([
      { name: 'true', modal: true, reach: tabFromClose },
      { name: "'trap-focus'", modal: 'trap-focus', reach: tabFromClose },
      { name: 'false', modal: false, reach: () => act(async () => byId('box').focus()) },
    ])(
      'blocks the pointer on the target with disableTargetInteraction and modal $name, while focus still reaches it',
      async ({ modal, reach }) => {
        const { user } = await render(
          <TourDemo
            steps={one('#box')}
            scene={<Scene />}
            rootProps={{ modal, disableTargetInteraction: true }}
          />,
        )
        await openTour(user, '1 of 2')
        await waitForHole(grown(byId('box'), 8))
        expect(document.elementFromPoint(...center(byId('box')))).not.toBe(byId('box'))
        await reach(user)
        expect(byId('box')).toHaveFocus()
      },
    )
  })

  describe('zero-size and hidden targets', () => {
    it.each([
      { name: 'a zero-size target', style: { width: '0px', height: '0px' } },
      { name: 'a display none target', style: { display: 'none' } },
    ])(
      'centers the step for $name, in the middle of the viewport, with no hole',
      async ({ style }) => {
        const { user } = await render(
          <TourDemo steps={one('#box')} scene={<Scene style={style} />} />,
        )
        await openTour(user, '1 of 2')
        await waitFor(() => {
          expect(positioner()).toHaveAttribute('data-centered')
        })
        expect(popup()).toHaveAttribute('data-centered')
        expect(screen.queryByTestId('spotlight')).toBe(null)
        expect(screen.queryByTestId('arrow')).toBe(null)
        expect(getComputedStyle(positioner()).position).toBe('fixed')
        await settle()
        const rect = positioner().getBoundingClientRect()
        expect(rect.left + rect.width / 2).toBeCloseTo(window.innerWidth / 2, 0)
        expect(rect.top + rect.height / 2).toBeCloseTo(window.innerHeight / 2, 0)
      },
    )
  })

  it('cuts out the transformed box of a target under a scale() ancestor', async () => {
    const { user } = await render(
      <TourDemo
        steps={one('#scaled')}
        scene={
          <Scene
            extra={
              <div
                style={{
                  transform: 'scale(2)',
                  transformOrigin: '0 0',
                  position: 'absolute',
                  left: '0px',
                  top: '0px',
                }}
              >
                <Box
                  id="scaled"
                  style={{ left: '100px', top: '75px', width: '50px', height: '20px' }}
                />
              </div>
            }
          />
        }
      />,
    )
    await openTour(user, '1 of 2')
    expect(byId('scaled').getBoundingClientRect().width).toBeCloseTo(100, 0)
    await waitForHole(grown(byId('scaled'), 8))
  })
})
