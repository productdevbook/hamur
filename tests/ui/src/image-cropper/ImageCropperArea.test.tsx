import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'
import {
  Cropper,
  INITIAL,
  LARGE,
  MOUSE,
  TOUCH,
  area,
  centreOf,
  current,
  dispatchKeyDown,
  drag,
  focus,
  formValue,
  grid,
  keyDown,
  keyUp,
  measure,
  press,
  reasons,
  root,
  setupLayout,
  stubPointerCapture,
  valueText,
  values,
  wait,
} from './fixtures'

const FREE_SHORTCUTS = 'Plus = - _ Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown'

/**
 * ImageCropper.Area and ImageCropper.Grid: the slider ARIA of the Area with its value text,
 * description and shortcuts, every key in both modes (physical, also in `rtl`), the step floor,
 * the commit of a key gesture, Escape without a gesture, the Grid's markup, and in a browser the
 * move by pointer, its commit, Escape and `pointercancel` restoring it, and focus on press.
 * Decisions 10 to 12, 15 to 21, 23, 49, 53 and the Keyboard, "Pointer and touch" and "Roles, names
 * and value text" sections of `docs/design/log/image-cropper.md` (Neutral test suite groups 4, 5
 * and 6, and Chromium group 2).
 */
describe('<ImageCropper.Area />', () => {
  setupLayout()
  const { render } = createRenderer()

  async function pointerSetup(props: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const result = await render(
      <Cropper {...props} rootProps={{ onValueChange, onValueCommitted, ...props.rootProps }} />,
    )
    await measure()
    onValueChange.mockClear()
    return { ...result, onValueChange, onValueCommitted }
  }

  async function setup(props: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const onZoomChange = vi.fn()
    const result = await render(
      <Cropper
        size={LARGE}
        {...props}
        rootProps={{ onValueChange, onValueCommitted, onZoomChange, ...props.rootProps }}
      />,
    )
    await measure()
    await focus(area())
    onValueChange.mockClear()
    onValueCommitted.mockClear()
    return { ...result, onValueChange, onValueCommitted, onZoomChange }
  }

  describe('ARIA', () => {
    it('is a named slider with a role description, one Tab stop and no orientation', async () => {
      await render(<Cropper />)
      await measure()
      expect(area()).toHaveAttribute('role', 'slider')
      expect(area()).toHaveAttribute('aria-roledescription', 'crop area')
      expect(area()).toHaveAttribute('aria-label', 'Crop area')
      expect(area()).toHaveAttribute('tabindex', '0')
      expect(area()).not.toHaveAttribute('aria-orientation')
      expect(area()).toHaveAccessibleName('Crop area')
    })

    it('gives x as aria-valuenow between 0 and the travel on x', async () => {
      await render(<Cropper />)
      await measure()
      expect(area()).toHaveAttribute('aria-valuenow', '120')
      expect(area()).toHaveAttribute('aria-valuemin', '0')
      expect(area()).toHaveAttribute('aria-valuemax', '240')
    })

    it('gives the whole rectangle as aria-valuetext', async () => {
      await render(<Cropper />)
      await measure()
      expect(area()).toHaveAttribute('aria-valuetext', valueText(INITIAL))
      expect(area().getAttribute('aria-valuetext')).toBe(
        '960 by 640 pixels, 120 pixels from the left, 80 from the top',
      )
    })

    it.each([
      { name: 'zoom', rootProps: { defaultZoom: 2 }, extra: ['zoom 200 percent'] },
      { name: 'rotation', rootProps: { defaultRotation: 180 }, extra: ['rotated 180 degrees'] },
      {
        name: 'flip horizontal',
        rootProps: { defaultFlip: 'horizontal' },
        extra: ['flipped horizontally'],
      },
      {
        name: 'flip vertical',
        rootProps: { defaultFlip: 'vertical' },
        extra: ['flipped vertically'],
      },
      {
        name: 'flip both',
        rootProps: { defaultFlip: 'both' },
        extra: ['flipped horizontally and vertically'],
      },
      {
        name: 'all three',
        rootProps: { defaultZoom: 1.5, defaultRotation: 180, defaultFlip: 'vertical' },
        extra: ['zoom 150 percent', 'rotated 180 degrees', 'flipped vertically'],
      },
    ])(
      'adds the $name part to the value text only when not default',
      async ({ rootProps, extra }) => {
        const defaultValue = { x: 100, y: 100, width: 200, height: 100 }
        await render(<Cropper rootProps={{ defaultValue, ...rootProps }} />)
        await measure()
        expect(area()).toHaveAttribute('aria-valuetext', valueText(defaultValue, extra))
      },
    )

    it('describes the Area with the instructions, its last child', async () => {
      await render(<Cropper />)
      await measure()
      const ids = area().getAttribute('aria-describedby')!.split(' ')
      const instructions = document.getElementById(ids[0])!
      expect(instructions.textContent).toBe(
        'Arrow keys move the crop. Alt and arrow keys resize it. Plus and minus zoom.',
      )
      expect(area().lastElementChild).toBe(instructions)
      expect(area()).toHaveAccessibleDescription(
        'Arrow keys move the crop. Alt and arrow keys resize it. Plus and minus zoom.',
      )
    })

    it('uses labels.areaInstructionsFixed in fixedArea', async () => {
      await render(<Cropper rootProps={{ fixedArea: true }} />)
      await measure()
      expect(area()).toHaveAccessibleDescription('Arrow keys move the crop. Plus and minus zoom.')
    })

    it('adds the Field description and error to aria-describedby and takes the Field label', async () => {
      await render(
        <Field.Root name="avatar" invalid>
          <Field.Label data-testid="label">Avatar</Field.Label>
          <Cropper rootProps={{ name: undefined }} />
          <Field.Description data-testid="description">Square works best</Field.Description>
          <Field.Error data-testid="error" match>
            Pick a crop
          </Field.Error>
        </Field.Root>,
      )
      await measure()
      const ids = area().getAttribute('aria-describedby')!.split(' ')
      expect(ids).toContain(screen.getByTestId('description').id)
      expect(ids).toContain(screen.getByTestId('error').id)
      expect(area()).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
      expect(area()).not.toHaveAttribute('aria-label')
      expect(area()).toHaveAccessibleName('Avatar')
    })

    it.each([
      { name: 'free mode', rootProps: {}, expected: FREE_SHORTCUTS },
      { name: 'fixedArea', rootProps: { fixedArea: true }, expected: 'Plus = - _' },
    ])('lists the shortcuts of $name in aria-keyshortcuts', async ({ rootProps, expected }) => {
      await render(<Cropper rootProps={rootProps} />)
      await measure()
      expect(area()).toHaveAttribute('aria-keyshortcuts', expected)
    })

    it('has no tabindex while disabled', async () => {
      await render(<Cropper rootProps={{ disabled: true }} />)
      await measure()
      expect(area()).not.toHaveAttribute('tabindex')
      expect(area()).toHaveAttribute('aria-disabled', 'true')
    })

    it('is the one Tab stop between the buttons around the Root', async () => {
      const { user } = await render(<Cropper around />)
      await measure()
      await focus(screen.getByTestId('before'))
      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(area())
      expect(area()).toHaveAttribute('data-focus-visible')
      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(screen.getByTestId('after'))
    })

    it('writes the crop as an absolutely positioned box with touch-action none', async () => {
      await render(<Cropper />)
      await measure()
      expect(area().style.position).toBe('absolute')
      expect(area().style.left).toBe('0px')
      expect(area().style.top).toBe('0px')
      expect(area().style.touchAction).toBe('none')
      expect(area().style.transform).toContain('translate(')
    })
  })

  describe('move keys', () => {
    it.each([
      { name: 'ArrowRight', key: 'ArrowRight', init: {}, expected: { ...INITIAL, x: 121 } },
      { name: 'ArrowLeft', key: 'ArrowLeft', init: {}, expected: { ...INITIAL, x: 119 } },
      { name: 'ArrowDown', key: 'ArrowDown', init: {}, expected: { ...INITIAL, y: 81 } },
      { name: 'ArrowUp', key: 'ArrowUp', init: {}, expected: { ...INITIAL, y: 79 } },
      {
        name: 'Shift+ArrowRight',
        key: 'ArrowRight',
        init: { shiftKey: true },
        expected: { ...INITIAL, x: 130 },
      },
      {
        name: 'Shift+ArrowUp',
        key: 'ArrowUp',
        init: { shiftKey: true },
        expected: { ...INITIAL, y: 70 },
      },
      { name: 'Home', key: 'Home', init: {}, expected: { ...INITIAL, x: 0 } },
      { name: 'End', key: 'End', init: {}, expected: { ...INITIAL, x: 240 } },
      { name: 'PageUp', key: 'PageUp', init: {}, expected: { ...INITIAL, y: 70 } },
      { name: 'PageDown', key: 'PageDown', init: {}, expected: { ...INITIAL, y: 90 } },
    ])('moves the crop with $name and prevents it', async ({ key, init, expected }) => {
      const { onValueChange } = await setup()
      expect(current()).toEqual(INITIAL)
      expect(await press(area(), key, init)).toBe(false)
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(current()).toEqual(expected)
      expect(area()).toHaveAttribute('aria-valuenow', String(expected.x))
    })

    it.each([
      { name: 'ArrowLeft at the left edge', first: 'Home', key: 'ArrowLeft' },
      { name: 'Home at the left edge', first: 'Home', key: 'Home' },
      { name: 'ArrowRight at the right edge', first: 'End', key: 'ArrowRight' },
    ])('prevents $name and changes nothing', async ({ first, key }) => {
      const { onValueChange } = await setup()
      await press(area(), first)
      const before = current()
      onValueChange.mockClear()
      expect(await press(area(), key)).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(before)
    })

    it('stops at the top edge with PageUp', async () => {
      const { onValueChange } = await setup()
      for (let index = 0; index < 9; index += 1) {
        await press(area(), 'PageUp')
      }
      expect(current().y).toBe(0)
      expect(values(onValueChange).at(-1)).toEqual({ ...INITIAL, y: 0 })
    })

    it.each([
      { name: 'a dir rtl ancestor', wrap: (node: any) => <div dir="rtl">{node}</div> },
      {
        name: 'DirectionProvider rtl',
        wrap: (node: any) => <DirectionProvider direction="rtl">{node}</DirectionProvider>,
      },
    ])('keeps the keys physical under $name', async ({ wrap }) => {
      const onValueChange = vi.fn()
      await render(wrap(<Cropper size={LARGE} rootProps={{ onValueChange }} />))
      await measure()
      await focus(area())
      await press(area(), 'ArrowLeft')
      expect(current()).toEqual({ ...INITIAL, x: 119 })
      await press(area(), 'Home')
      expect(current().x).toBe(0)
    })

    it('moves by the screen floor of the step at a small scale (decision 16)', async () => {
      // 400 by 300: a third of a CSS px per image px, so the step is 3 and the large step 30.
      const { onValueChange } = await setup({ size: undefined })
      await press(area(), 'ArrowRight')
      expect(values(onValueChange)).toEqual([{ ...INITIAL, x: 123 }])
      await press(area(), 'ArrowRight', { shiftKey: true })
      expect(values(onValueChange).at(-1)).toEqual({ ...INITIAL, x: 153 })
      await press(area(), 'ArrowDown', { altKey: true })
      expect(values(onValueChange).at(-1)).toEqual({ ...INITIAL, x: 153, height: 643 })
    })

    it('keeps the given step once the zoom brings a CSS px to an image px', async () => {
      const { onValueChange } = await setup({ size: undefined, rootProps: { defaultZoom: 3 } })
      await press(area(), 'ArrowRight')
      expect(values(onValueChange)).toEqual([{ ...INITIAL, x: 121 }])
    })

    it('uses the step and largeStep props', async () => {
      const { onValueChange } = await setup({ rootProps: { step: 5, largeStep: 50 } })
      await press(area(), 'ArrowRight')
      await press(area(), 'ArrowLeft', { shiftKey: true })
      expect(values(onValueChange)).toEqual([
        { ...INITIAL, x: 125 },
        { ...INITIAL, x: 75 },
      ])
    })

    it('moves the crop the same way in fixedArea', async () => {
      const { onValueChange } = await setup({ rootProps: { fixedArea: true } })
      const before = current()
      expect(await press(area(), 'ArrowRight')).toBe(false)
      expect(values(onValueChange)).toEqual([{ ...before, x: before.x + 1 }])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(area()).toHaveAttribute('aria-valuenow', String(before.x + 1))
    })

    it('handles no key pressed on another element', async () => {
      const { onValueChange } = await setup({ around: true })
      await focus(screen.getByTestId('after'))
      await keyDown(screen.getByTestId('after'), 'ArrowRight')
      await keyDown(screen.getByTestId('after'), '+')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(INITIAL)
    })

    it('handles no key while disabled', async () => {
      const { onValueChange } = await setup({ rootProps: { disabled: true } })
      expect(await dispatchKeyDown(area(), 'ArrowRight')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('resize keys', () => {
    it.each([
      {
        name: 'Alt+ArrowRight widens',
        key: 'ArrowRight',
        shiftKey: false,
        expected: { ...INITIAL, width: 961 },
      },
      {
        name: 'Alt+ArrowLeft narrows',
        key: 'ArrowLeft',
        shiftKey: false,
        expected: { ...INITIAL, width: 959 },
      },
      {
        name: 'Alt+ArrowDown heightens',
        key: 'ArrowDown',
        shiftKey: false,
        expected: { ...INITIAL, height: 641 },
      },
      {
        name: 'Alt+ArrowUp shortens',
        key: 'ArrowUp',
        shiftKey: false,
        expected: { ...INITIAL, height: 639 },
      },
      {
        name: 'Alt+Shift+ArrowRight widens by the large step',
        key: 'ArrowRight',
        shiftKey: true,
        expected: { ...INITIAL, width: 970 },
      },
      {
        name: 'Alt+Shift+ArrowUp shortens by the large step',
        key: 'ArrowUp',
        shiftKey: true,
        expected: { ...INITIAL, height: 630 },
      },
    ])('$name, anchored at the top-left', async ({ key, shiftKey, expected }) => {
      const { onValueChange } = await setup()
      expect(await press(area(), key, { altKey: true, shiftKey })).toBe(false)
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
    })

    it.each([
      { name: 'Alt+ArrowRight', key: 'ArrowRight' },
      { name: 'Alt+ArrowDown', key: 'ArrowDown' },
    ])('moves the other side with a locked ratio for $name', async ({ key }) => {
      const { onValueChange } = await setup({ rootProps: { aspectRatio: 1 } })
      expect(current()).toEqual({ x: 280, y: 80, width: 640, height: 640 })
      await press(area(), key, { altKey: true })
      const [crop] = values(onValueChange)
      expect(crop.width).toBe(641)
      expect(crop.height).toBe(641)
      expect(crop.x).toBe(280)
    })

    it('prevents Alt+ArrowRight at the right bound and changes nothing', async () => {
      const { onValueChange } = await setup()
      await press(area(), 'End')
      expect(current()).toEqual({ ...INITIAL, x: 240 })
      onValueChange.mockClear()
      expect(await press(area(), 'ArrowRight', { altKey: true })).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'Alt+ArrowRight', key: 'ArrowRight' },
      { name: 'Alt+ArrowDown', key: 'ArrowDown' },
    ])('does not handle or prevent $name in fixedArea', async ({ key }) => {
      const { onValueChange } = await setup({ rootProps: { fixedArea: true } })
      expect(await press(area(), key, { altKey: true })).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('zoom keys', () => {
    it.each([
      { name: '+', key: '+', direction: 1 },
      { name: '=', key: '=', direction: 1 },
      { name: '-', key: '-', direction: -1 },
      { name: '_', key: '_', direction: -1 },
    ])(
      'zooms by zoomStep with $name and leaves the value in free mode',
      async ({ key, direction }) => {
        const { onValueChange, onZoomChange } = await setup({ rootProps: { defaultZoom: 2 } })
        expect(await press(area(), key)).toBe(false)
        expect(onZoomChange).toHaveBeenCalledTimes(1)
        expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(2 + direction * 0.1)
        expect(onZoomChange.mock.calls[0][1].reason).toBe('keyboard')
        expect(formValue().zoom).toBeCloseTo(2 + direction * 0.1)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(current()).toEqual(INITIAL)
      },
    )

    it('uses the zoomStep prop', async () => {
      const { onZoomChange } = await setup({ rootProps: { zoomStep: 0.5 } })
      await press(area(), '+')
      expect(onZoomChange.mock.calls[0][0]).toBeCloseTo(1.5)
    })

    it('does not zoom past maxZoom', async () => {
      const { onZoomChange } = await setup({ rootProps: { defaultZoom: 5 } })
      await press(area(), '+')
      expect(onZoomChange).not.toHaveBeenCalled()
      expect(formValue().zoom).toBe(5)
    })

    it.each([
      { name: '+ shrinks', key: '+', grows: false },
      { name: '- grows', key: '-', grows: true },
    ])('changes the value about the Area centre in fixedArea: $name', async ({ key, grows }) => {
      const { onValueChange, onZoomChange } = await setup({
        rootProps: { fixedArea: true, defaultZoom: 2 },
      })
      const before = current()
      expect(await press(area(), key)).toBe(false)
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      const after = current()
      expect(after.width > before.width).toBe(grows)
      expect(
        Math.abs(after.x + after.width / 2 - (before.x + before.width / 2)),
      ).toBeLessThanOrEqual(1)
      expect(
        Math.abs(after.y + after.height / 2 - (before.y + before.height / 2)),
      ).toBeLessThanOrEqual(1)
    })
  })

  describe('Escape without a gesture', () => {
    it('is not handled and propagates', async () => {
      const onKeyDown = vi.fn()
      const onValueChange = vi.fn()
      await render(
        <div onKeyDown={onKeyDown}>
          <Cropper size={LARGE} rootProps={{ onValueChange }} />
        </div>,
      )
      await measure()
      await focus(area())
      onValueChange.mockClear()
      expect(await press(area(), 'Escape')).toBe(true)
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('closes a surrounding Dialog', async () => {
      const onOpenChange = vi.fn()
      await render(
        <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <Dialog.Title>Crop</Dialog.Title>
              <Cropper size={LARGE} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await measure()
      await focus(area())
      await keyDown(area(), 'Escape')
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
    })
  })

  describe('commit', () => {
    it('commits once on the keyup of held keys', async () => {
      const { onValueChange, onValueCommitted } = await setup()
      await keyDown(area(), 'ArrowRight')
      await keyDown(area(), 'ArrowRight', { repeat: true })
      await keyDown(area(), 'ArrowRight', { repeat: true })
      expect(values(onValueChange).map((crop) => crop.x)).toEqual([121, 122, 123])
      expect(onValueCommitted).not.toHaveBeenCalled()
      await keyUp(area(), 'ArrowRight')
      expect(values(onValueCommitted)).toEqual([{ ...INITIAL, x: 123 }])
      expect(reasons(onValueCommitted)).toEqual(['keyboard'])
    })

    it('commits after 300 ms without a keyup', async () => {
      const { onValueCommitted } = await setup()
      await keyDown(area(), 'ArrowDown')
      await wait(100)
      expect(onValueCommitted).not.toHaveBeenCalled()
      await wait(400)
      expect(values(onValueCommitted)).toEqual([{ ...INITIAL, y: 81 }])
    })

    it('commits on blur', async () => {
      const { onValueCommitted } = await setup({ around: true })
      await keyDown(area(), 'ArrowDown')
      expect(onValueCommitted).not.toHaveBeenCalled()
      await focus(screen.getByTestId('after'))
      expect(values(onValueCommitted)).toEqual([{ ...INITIAL, y: 81 }])
      await wait(400)
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
    })

    it('neither changes nor commits for a key at a bound', async () => {
      const { onValueChange, onValueCommitted } = await setup()
      await press(area(), 'Home')
      onValueChange.mockClear()
      onValueCommitted.mockClear()
      await press(area(), 'ArrowLeft')
      await wait(400)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('does not commit a value the app changes through the props', async () => {
      const onValueCommitted = vi.fn()
      const { setProps } = await render(
        <Cropper rootProps={{ value: INITIAL, onValueCommitted }} />,
      )
      await measure()
      await setProps({ rootProps: { value: { ...INITIAL, x: 0 }, onValueCommitted } })
      await wait(400)
      expect(current().x).toBe(0)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })
  })

  describe('Grid', () => {
    it('is an aria-hidden div with 3 rows and 3 columns by default', async () => {
      await render(<Cropper />)
      await measure()
      expect(grid().tagName).toBe('DIV')
      expect(grid()).toHaveAttribute('aria-hidden', 'true')
      expect(grid()).toHaveAttribute('data-rows', '3')
      expect(grid()).toHaveAttribute('data-columns', '3')
      expect(grid().style.getPropertyValue('--grid-rows')).toBe('3')
      expect(grid().style.getPropertyValue('--grid-columns')).toBe('3')
      expect(grid().style.position).toBe('absolute')
      expect(grid().style.pointerEvents).toBe('none')
      expect(area()).toContainElement(grid())
    })

    it('takes rows and columns', async () => {
      await render(<Cropper gridProps={{ rows: 4, columns: 2 }} />)
      await measure()
      expect(grid()).toHaveAttribute('data-rows', '4')
      expect(grid()).toHaveAttribute('data-columns', '2')
      expect(grid().style.getPropertyValue('--grid-rows')).toBe('4')
      expect(grid().style.getPropertyValue('--grid-columns')).toBe('2')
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

    it('moves the crop by the image px under a drag of the Area and commits once on release', async () => {
      const { onValueChange, onValueCommitted } = await pointerSetup()
      const gesture = await drag(area(), centreOf(area()))
      expect(area()).toHaveAttribute('data-dragging')
      expect(root()).toHaveAttribute('data-dragging')
      expect(grid()).toHaveAttribute('data-dragging')
      await gesture.move(10, 0)
      await gesture.move(20, 10)
      expect(values(onValueChange)).toEqual([
        { ...INITIAL, x: 150 },
        { ...INITIAL, x: 180, y: 110 },
      ])
      expect(reasons(onValueChange)).toEqual(['drag', 'drag'])
      expect(onValueCommitted).not.toHaveBeenCalled()
      await gesture.release()
      expect(values(onValueCommitted)).toEqual([{ ...INITIAL, x: 180, y: 110 }])
      expect(reasons(onValueCommitted)).toEqual(['drag'])
      expect(area()).not.toHaveAttribute('data-dragging')
    })

    it.each(['disabled', 'readOnly'])('cancels a drag when %s becomes true', async (flag) => {
      const actionsRef: { current: any } = { current: null }
      const { setProps, onValueChange, onValueCommitted } = await pointerSetup({
        rootProps: { actionsRef },
        viewportProps: { style: { display: 'block' } },
      })
      const gesture = await drag(area(), centreOf(area()))
      await gesture.move(30, 0)
      expect(actionsRef.current.getDetails().crop).toEqual({ ...INITIAL, x: 210 })
      await setProps({ rootProps: { actionsRef, onValueChange, onValueCommitted, [flag]: true } })
      await gesture.release()
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(actionsRef.current.getDetails().crop).toEqual(INITIAL)
    })

    it('captures the pointer on the Area and keeps moving outside the Viewport', async () => {
      const { onValueChange } = await pointerSetup()
      const gesture = await drag(area(), centreOf(area()))
      expect(Element.prototype.setPointerCapture).toHaveBeenCalledWith(MOUSE.pointerId)
      expect((Element.prototype.setPointerCapture as any).mock.contexts[0]).toBe(area())
      await gesture.move(-1000, 0)
      expect(values(onValueChange).at(-1)).toEqual({ ...INITIAL, x: 0 })
      await gesture.release()
    })

    it('focuses the Area on press without scrolling', async () => {
      await pointerSetup({ around: true })
      await focus(screen.getByTestId('before'))
      const focusSpy = vi.spyOn(area(), 'focus')
      const gesture = await drag(area(), centreOf(area()))
      expect(document.activeElement).toBe(area())
      expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true })
      await gesture.release()
    })

    it('restores the crop on Escape mid-drag with escape-key and keeps a Dialog open', async () => {
      const onOpenChange = vi.fn()
      const onValueChange = vi.fn()
      await render(
        <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <Dialog.Title>Crop</Dialog.Title>
              <Cropper rootProps={{ onValueChange }} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await measure()
      onValueChange.mockClear()
      const gesture = await drag(area(), centreOf(area()))
      await gesture.move(30, 0)
      expect(current()).toEqual({ ...INITIAL, x: 210 })
      expect(document.activeElement).toBe(area())
      expect(await fireEvent.keyDown(area(), { key: 'Escape' })).toBe(false)
      expect(values(onValueChange).at(-1)).toEqual(INITIAL)
      expect(reasons(onValueChange).at(-1)).toBe('escape-key')
      expect(current()).toEqual(INITIAL)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dialog')).toBeInTheDocument()
      expect(area()).not.toHaveAttribute('data-dragging')
    })

    it('restores the crop on pointercancel with none', async () => {
      const { onValueChange, onValueCommitted } = await pointerSetup()
      const gesture = await drag(area(), centreOf(area()))
      await gesture.move(30, 0)
      expect(current()).toEqual({ ...INITIAL, x: 210 })
      await gesture.cancel()
      expect(values(onValueChange).at(-1)).toEqual(INITIAL)
      expect(reasons(onValueChange).at(-1)).toBe('none')
      expect(current()).toEqual(INITIAL)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('ignores a secondary button press', async () => {
      const { onValueChange } = await pointerSetup()
      const gesture = await drag(area(), centreOf(area()), { ...MOUSE, button: 2 })
      await gesture.move(30, 0)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(area()).not.toHaveAttribute('data-dragging')
    })

    it('moves the crop by a touch drag', async () => {
      const { onValueChange } = await pointerSetup()
      const gesture = await drag(area(), centreOf(area()), TOUCH)
      await gesture.move(-10, 0)
      expect(values(onValueChange)).toEqual([{ ...INITIAL, x: 90 }])
      await gesture.release()
    })

    it('does nothing while disabled', async () => {
      const { onValueChange } = await pointerSetup({ rootProps: { disabled: true } })
      const gesture = await drag(area(), centreOf(area()))
      await gesture.move(30, 0)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
