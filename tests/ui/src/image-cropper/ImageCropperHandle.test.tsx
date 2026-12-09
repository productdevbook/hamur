import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  CORNERS,
  Cropper,
  EDGES,
  INITIAL,
  LARGE,
  area,
  centreOf,
  current,
  dispatchKeyDown,
  drag,
  focus,
  handle,
  measure,
  reasons,
  root,
  setupLayout,
  stubPointerCapture,
  values,
  wait,
} from './fixtures'

/**
 * ImageCropper.Handle: every Handle hidden from the accessibility tree and out of the Tab order
 * (the Area is a slider, whose children are presentational: decision 201), no keys on a Handle, no
 * Handles in `fixedArea`, the duplicate-position warning, and in a browser the resize by pointer
 * with its anchor, bounds, locked ratio and Shift, focusing the Area. Decisions 13, 14, 21, 23, 47
 * and the Keyboard, "Pointer and touch" and "Roles, names and value text" sections of
 * `docs/design/log/image-cropper.md` (Neutral test suite group 7, Chromium group 2).
 */
describe('<ImageCropper.Handle />', () => {
  setupLayout()
  const { render } = createRenderer()

  async function pointerSetup(rootProps: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    await render(<Cropper rootProps={{ onValueChange, onValueCommitted, ...rootProps }} />)
    await measure()
    onValueChange.mockClear()
    return { onValueChange, onValueCommitted }
  }

  async function setup(props: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const result = await render(
      <Cropper size={LARGE} {...props} rootProps={{ onValueChange, ...props.rootProps }} />,
    )
    await measure()
    onValueChange.mockClear()
    return { ...result, onValueChange }
  }

  describe('accessibility tree', () => {
    it.each([...EDGES, ...CORNERS].map((position) => ({ position })))(
      'hides the $position Handle with no role and no tabindex',
      async ({ position }) => {
        await setup()
        const element = handle(position)
        expect(element.tagName).toBe('DIV')
        expect(element).toHaveAttribute('aria-hidden', 'true')
        expect(element).not.toHaveAttribute('role')
        expect(element).not.toHaveAttribute('tabindex')
        expect(element).not.toHaveAttribute('aria-label')
        expect(element).not.toHaveAttribute('aria-valuenow')
        expect(element).toHaveAttribute('data-position', position)
        expect(element.style.touchAction).toBe('none')
      },
    )

    it('marks the edges and the corners', async () => {
      await setup()
      EDGES.forEach((position) => {
        expect(handle(position)).toHaveAttribute('data-edge')
        expect(handle(position)).not.toHaveAttribute('data-corner')
      })
      CORNERS.forEach((position) => {
        expect(handle(position)).toHaveAttribute('data-corner')
        expect(handle(position)).not.toHaveAttribute('data-edge')
      })
    })

    it('leaves the Area the only control: Tab goes from the Area to what follows', async () => {
      const { user } = await setup({ around: true })
      await focus(screen.getByTestId('before'))
      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(area())
      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(screen.getByTestId('after'))
    })

    it('writes an absolute position with touch-action none', async () => {
      await setup()
      expect(handle('right').style.position).toBe('absolute')
      expect(handle('right').style.left).toBe('100%')
      expect(handle('right').style.top).toBe('50%')
      expect(handle('right').style.touchAction).toBe('none')
    })
  })

  describe('keys', () => {
    it.each(EDGES.map((position) => ({ position })))(
      'handles no key dispatched on the $position Handle',
      async ({ position }) => {
        const { onValueChange } = await setup()
        expect(await dispatchKeyDown(handle(position), 'ArrowRight')).toBe(true)
        expect(await dispatchKeyDown(handle(position), 'ArrowDown')).toBe(true)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(current()).toEqual(INITIAL)
      },
    )
  })

  describe('fixedArea', () => {
    it('renders no Handle', async () => {
      await setup({ rootProps: { fixedArea: true } })
      expect(area()).toBeInTheDocument()
      ;[...EDGES, ...CORNERS].forEach((position) => {
        expect(screen.queryByTestId(`handle-${position}`)).toBe(null)
      })
    })
  })

  describe('development warnings', () => {
    it('warns for two Handles with the same position', async () => {
      await expect(async () => {
        await render(<Cropper handles={['top', 'top', 'right']} />)
        await measure()
        await wait(20)
      }).toWarnDev('position')
    })
  })

  describe.skipIf(isJSDOM)('pointer in a browser', () => {
    let restoreCapture: () => void

    beforeEach(() => {
      restoreCapture = stubPointerCapture()
    })

    afterEach(() => {
      restoreCapture()
    })

    it('resizes from the right edge with the left edge anchored', async () => {
      const { onValueChange, onValueCommitted } = await pointerSetup()
      const gesture = await drag(handle('right'), centreOf(handle('right')))
      expect(handle('right')).toHaveAttribute('data-dragging')
      expect(area()).toHaveAttribute('data-resizing')
      expect(area()).toHaveAttribute('data-dragging')
      expect(root()).toHaveAttribute('data-dragging')
      await gesture.move(10, 0)
      expect(values(onValueChange)).toEqual([{ ...INITIAL, width: 990 }])
      expect(reasons(onValueChange)).toEqual(['drag'])
      await gesture.release()
      expect(values(onValueCommitted)).toEqual([{ ...INITIAL, width: 990 }])
      expect(area()).not.toHaveAttribute('data-resizing')
    })

    it('slides along the bound and never moves the anchor', async () => {
      const { onValueChange } = await pointerSetup()
      const gesture = await drag(handle('right'), centreOf(handle('right')))
      await gesture.move(200, 0)
      expect(values(onValueChange).at(-1)).toEqual({ ...INITIAL, width: 1080 })
      await gesture.release()
    })

    it.each([
      {
        name: 'bottom-right',
        position: 'bottom-right',
        dx: 10,
        dy: 10,
        expected: { ...INITIAL, width: 990, height: 670 },
      },
      {
        name: 'top-left',
        position: 'top-left',
        dx: -10,
        dy: -10,
        expected: { x: 90, y: 50, width: 990, height: 670 },
      },
      {
        name: 'bottom-right past the bottom',
        position: 'bottom-right',
        dx: 10,
        dy: 100,
        expected: { ...INITIAL, width: 990, height: 720 },
      },
    ] as const)(
      'resizes from the $name corner with the opposite corner anchored',
      async ({ position, dx, dy, expected }) => {
        const { onValueChange } = await pointerSetup()
        const gesture = await drag(handle(position), centreOf(handle(position)))
        await gesture.move(dx, dy)
        expect(values(onValueChange).at(-1)).toEqual(expected)
        await gesture.release()
      },
    )

    it('keeps the ratio of a free crop while Shift is held', async () => {
      const { onValueChange } = await pointerSetup()
      const gesture = await drag(handle('bottom-right'), centreOf(handle('bottom-right')))
      await gesture.move(30, 20, { shiftKey: true })
      const crop = values(onValueChange).at(-1)
      expect(crop).toEqual({ ...INITIAL, width: 1050, height: 700 })
      await gesture.release()
    })

    it('changes the other side about the centre line for an edge with a locked ratio', async () => {
      const { onValueChange } = await pointerSetup({ aspectRatio: 1 })
      expect(current()).toEqual({ x: 280, y: 80, width: 640, height: 640 })
      const gesture = await drag(handle('right'), centreOf(handle('right')))
      await gesture.move(10, 0)
      expect(values(onValueChange).at(-1)).toEqual({ x: 280, y: 65, width: 670, height: 670 })
      await gesture.release()
    })

    it('focuses the Area on a press on an edge Handle', async () => {
      await pointerSetup()
      expect(document.activeElement).not.toBe(area())
      const gesture = await drag(handle('bottom'), centreOf(handle('bottom')))
      expect(document.activeElement).toBe(area())
      await gesture.release()
    })
  })
})
