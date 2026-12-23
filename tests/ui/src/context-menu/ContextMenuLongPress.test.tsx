import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '@base-ui/react/context-menu'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { perform, tick, useWarningClock } from '../neutral/timing'

/**
 * The long press of ContextMenu.Trigger on Pointer Events. It replaces upstream's touch event
 * tests, which `vitest.neutral.mts` lists as retired.
 */

const TOUCH_LIKE = [{ pointerType: 'touch' }, { pointerType: 'pen' }]

async function pointer(type: string, target: EventTarget, init: PointerEventInit = {}) {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: 100,
    clientY: 100,
    ...init,
  })
  await fireEvent(target as Element, event)
  return event
}

async function contextMenu(target: Element, init: PointerEventInit = {}) {
  const Constructor = init.pointerType === undefined ? MouseEvent : PointerEvent
  const event = new Constructor('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: 100,
    clientY: 100,
    ...init,
  })
  await fireEvent(target, event)
  return event
}

async function click(target: Element, detail: number) {
  await fireEvent(target, new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
}

async function hold(target: Element, init: PointerEventInit = {}) {
  const down = await pointer('pointerdown', target, init)
  await tick(500)
  return down
}

async function pressOutside() {
  await fireEvent.mouseDown(document.body)
}

const trigger = () => screen.getByTestId('trigger')
const menu = () => screen.queryByRole('menu')
const pressing = () => trigger().getAttribute('data-pressing')

interface AreaProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  childProps?: Record<string, any>
  showTrigger?: boolean
}

function Area({ rootProps, triggerProps, childProps, showTrigger = true }: AreaProps) {
  return (
    <div data-testid="scroller">
      <ContextMenu.Root {...rootProps}>
        {showTrigger && (
          <ContextMenu.Trigger data-testid="trigger" {...triggerProps}>
            <button type="button" data-testid="child" {...childProps}>
              Area
            </button>
          </ContextMenu.Trigger>
        )}
        <ContextMenu.Portal>
          <ContextMenu.Positioner data-testid="positioner">
            <ContextMenu.Popup style={{ width: 80, height: 40 }}>
              <ContextMenu.Item>Copy</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      <div data-testid="sibling">Sibling</div>
    </div>
  )
}

function Nested({ innerDisabled = false }: { innerDisabled?: boolean }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger data-testid="trigger">
        outer
        <ContextMenu.Root disabled={innerDisabled}>
          <ContextMenu.Trigger data-testid="inner">inner</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup data-testid="inner-menu" />
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup data-testid="outer-menu" />
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

describe('<ContextMenu.Trigger /> long press', () => {
  const { render, renderToString } = createRenderer()

  useWarningClock()
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(TOUCH_LIKE)('opens at 500 ms for a $pointerType, not before', async ({ pointerType }) => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    const down = await pointer('pointerdown', trigger(), { pointerType })
    await tick(499)
    expect(menu()).toBe(null)
    expect(onOpenChange).toHaveBeenCalledTimes(0)

    await tick(1)
    expect(menu()).not.toBe(null)
    await tick(2000)
    await pointer('pointerup', trigger(), { pointerType })

    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onOpenChange.mock.calls[0][1].event.type).toBe(down.type)
    expect(onOpenChange.mock.calls[0][1].event.pointerType).toBe(pointerType)
  })

  it('does not open after a release before the delay', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await tick(499)
    await pointer('pointerup', trigger())
    await tick(1000)

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(menu()).toBe(null)
  })

  it('never long presses with a mouse, and keeps the right click', async () => {
    await render(<Area />)

    await pointer('pointerdown', trigger(), { pointerType: 'mouse' })
    await tick(2000)
    expect(menu()).toBe(null)
    expect(pressing()).toBe(null)
    await pointer('pointerup', trigger(), { pointerType: 'mouse' })

    await pointer('pointerdown', trigger(), { pointerType: 'mouse', button: 2 })
    const event = await contextMenu(trigger(), { button: 2 })
    expect(event.defaultPrevented).toBe(true)
    expect(menu()).not.toBe(null)
  })

  it('keeps a press that moves 10 px and cancels one that moves further', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await pointer('pointermove', trigger(), { clientX: 108, clientY: 108 })
    await tick(1000)
    expect(onOpenChange).not.toHaveBeenCalled()
    await pointer('pointerup', trigger())

    await pointer('pointerdown', trigger())
    await pointer('pointermove', trigger(), { clientX: 106, clientY: 108 })
    await tick(500)
    expect(menu()).not.toBe(null)
  })

  it.each([
    { name: 'a pointercancel', cancel: () => pointer('pointercancel', trigger()) },
    {
      name: 'a second pointer',
      cancel: () => pointer('pointerdown', document.body, { pointerId: 2, isPrimary: false }),
    },
    {
      name: 'a scroll of an ancestor',
      cancel: () => fireEvent(screen.getByTestId('scroller'), new Event('scroll')),
    },
    { name: 'a scroll of the page', cancel: () => fireEvent(document as any, new Event('scroll')) },
    { name: 'Escape', cancel: () => fireEvent.keyDown(document.body, { key: 'Escape' }) },
    {
      name: 'the window losing focus',
      cancel: () => perform(() => window.dispatchEvent(new Event('blur'))),
    },
    {
      name: 'a hidden page',
      cancel: async () => {
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
        await perform(() => document.dispatchEvent(new Event('visibilitychange')))
      },
    },
  ])('cancels a pending press on $name', async ({ cancel }) => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await tick(250)
    expect(pressing()).toBe('')
    await cancel()
    expect(pressing()).toBe(null)
    await tick(1000)

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(menu()).toBe(null)
  })

  it('cancels a press that becomes multi-touch, and does not resume it', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)
    const second = { pointerId: 2, isPrimary: false, clientX: 120 }

    for (let round = 0; round < 2; round += 1) {
      await pointer('pointerdown', trigger())
      expect(pressing()).toBe('')
      await pointer('pointerdown', trigger(), second)
      expect(pressing()).toBe(null)
      await pointer('pointerup', trigger(), second)
      await tick(500)
      await pointer('pointerup', trigger())
    }

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(menu()).toBe(null)
  })

  it.each([
    { name: 'a move', cancel: () => pointer('pointermove', trigger(), { clientX: 112 }) },
    {
      name: 'a second pointer',
      cancel: () => pointer('pointerdown', document.body, { pointerId: 2, isPrimary: false }),
    },
    { name: 'a scroll', cancel: () => fireEvent(document as any, new Event('scroll')) },
    { name: 'Escape', cancel: () => fireEvent.keyDown(document.body, { key: 'Escape' }) },
  ])('ignores the platform menu of a press that $name canceled', async ({ cancel }) => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await cancel()
    await fireEvent.keyDown(document.body, { key: 'Shift' })
    await tick(400)
    await pointer('pointercancel', trigger())
    const event = await contextMenu(trigger(), { pointerType: 'touch' })

    expect(event.defaultPrevented).toBe(true)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it.each(TOUCH_LIKE)(
    'opens once when the platform takes the $pointerType pointer for its menu',
    async ({ pointerType }) => {
      const onOpenChange = vi.fn()
      await render(<Area rootProps={{ onOpenChange }} />)

      await pointer('pointerdown', trigger(), { pointerType })
      await tick(400)
      await pointer('pointercancel', trigger(), { pointerType })
      expect(menu()).toBe(null)
      const event = await contextMenu(trigger(), { pointerType })
      await tick(1000)

      expect(event.defaultPrevented).toBe(true)
      expect(menu()).not.toBe(null)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
    },
  )

  it.each([
    { name: 'keyboard', init: { pointerType: '', pointerId: -1 } },
    { name: 'mouse', init: { pointerType: 'mouse', pointerId: 5, button: 2 } },
  ])('leaves the $name context menu of another element alone', async ({ name, init }) => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)
    const sibling = screen.getByTestId('sibling')

    await pointer('pointerdown', trigger())
    await tick(200)
    expect(pressing()).toBe('')
    if (name === 'mouse') {
      await pointer('pointerdown', sibling, init)
    }
    const event = await contextMenu(sibling, init)
    await tick(1000)

    expect(event.defaultPrevented).toBe(false)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('starts no text selection in the pressed area, and leaves the rest of the page alone', async () => {
    await render(<Area />)
    const select = async (target: Element) => {
      const event = new Event('selectstart', { bubbles: true, cancelable: true })
      await fireEvent(target, event)
      return event.defaultPrevented
    }
    expect(await select(screen.getByTestId('child'))).toBe(false)

    await pointer('pointerdown', trigger())
    expect(await select(screen.getByTestId('child'))).toBe(true)
    expect(await select(screen.getByTestId('sibling'))).toBe(false)
    await pointer('pointerup', trigger())
  })

  it('keeps a pending press through a scroll that does not move the area', async () => {
    await render(<Area />)

    await pointer('pointerdown', trigger())
    await fireEvent(screen.getByTestId('sibling'), new Event('scroll'))
    await tick(500)

    expect(menu()).not.toBe(null)
  })

  it('ignores the platform menu of a press that a move canceled', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await pointer('pointermove', trigger(), { clientX: 140 })
    const event = await contextMenu(trigger())

    expect(event.defaultPrevented).toBe(true)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('opens once when the platform menu comes before the delay', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await tick(200)
    const event = await contextMenu(trigger())
    expect(event.defaultPrevented).toBe(true)
    expect(menu()).not.toBe(null)

    await tick(1000)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][1].event.type).toBe('contextmenu')
  })

  it('does nothing when the platform menu comes after the delay', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ onOpenChange }} />)

    await hold(trigger())
    const event = await contextMenu(trigger())

    expect(event.defaultPrevented).toBe(true)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
  })

  it('keeps the click after a hold from the content, not a keyboard click or the next tap', async () => {
    const onClick = vi.fn()
    await render(<Area childProps={{ onClick }} />)
    const child = () => screen.getByTestId('child')

    await hold(child())
    await pointer('pointerup', child())
    await click(child(), 1)
    expect(onClick).toHaveBeenCalledTimes(0)

    await click(child(), 0)
    expect(onClick).toHaveBeenCalledTimes(1)

    await pointer('pointerdown', child())
    await pointer('pointerup', child())
    await click(child(), 1)
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('stays open while the opening press is down and for 500 ms after it', async () => {
    await render(<Area />)

    await hold(trigger())
    await tick(2000)
    await pressOutside()
    expect(menu()).not.toBe(null)

    await pointer('pointerup', trigger())
    await tick(499)
    await pressOutside()
    expect(menu()).not.toBe(null)

    await tick(1)
    await pressOutside()
    expect(menu()).toBe(null)
  })

  it('stays open when a second pointer goes down outside before the opening one lifts', async () => {
    await render(<Area />)
    const second = { pointerId: 2, isPrimary: false }

    await hold(trigger())
    await pointer('pointerdown', document.body, second)
    await pointer('pointerup', document.body, second)
    await tick(1000)
    await pointer('pointerdown', document.body, second)
    await pressOutside()
    await pointer('pointerup', document.body, second)
    expect(menu()).not.toBe(null)

    await pointer('pointerup', trigger())
    await tick(500)
    await pressOutside()
    expect(menu()).toBe(null)
  })

  it('keeps the release click from the content after Escape closed the menu', async () => {
    const onClick = vi.fn()
    await render(<Area childProps={{ onClick }} />)
    const child = () => screen.getByTestId('child')

    await hold(child(), { pointerType: 'pen' })
    expect(menu()).not.toBe(null)
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    await fireEvent.keyDown(document.activeElement!, { key: 'Shift' })
    await tick(1000)
    expect(menu()).toBe(null)
    await pointer('pointerup', child(), { pointerType: 'pen' })
    await click(child(), 1)
    expect(onClick).toHaveBeenCalledTimes(0)

    await pointer('pointerdown', child(), { pointerType: 'pen' })
    await pointer('pointerup', child(), { pointerType: 'pen' })
    await click(child(), 1)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('has data-pressing only while the press is pending', async () => {
    await render(<Area />)
    expect(pressing()).toBe(null)

    await pointer('pointerdown', trigger())
    expect(pressing()).toBe('')
    await pointer('pointerup', trigger())
    expect(pressing()).toBe(null)

    await pointer('pointerdown', trigger())
    await tick(499)
    expect(pressing()).toBe('')
    await tick(1)
    expect(menu()).not.toBe(null)
    expect(pressing()).toBe(null)
  })

  describe('server-side rendering', () => {
    it('has no data-pressing in the server HTML', async () => {
      const { container } = await renderToString(<Area />)

      const element = container.querySelector('[data-testid="trigger"]') as HTMLElement
      expect(element).not.toBe(null)
      expect(element).not.toHaveAttribute('data-pressing')
    })
  })

  it('does not long press while disabled', async () => {
    const onOpenChange = vi.fn()
    await render(<Area rootProps={{ disabled: true, onOpenChange }} />)

    await pointer('pointerdown', trigger())
    expect(pressing()).toBe(null)
    await tick(1000)
    const event = await contextMenu(trigger())

    expect(event.defaultPrevented).toBe(false)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('cancels a pending press when it becomes disabled', async () => {
    const onOpenChange = vi.fn()
    const { setProps } = await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    expect(pressing()).toBe('')
    await setProps({ rootProps: { onOpenChange, disabled: true } })
    expect(pressing()).toBe(null)
    await setProps({ rootProps: { onOpenChange } })
    await tick(1000)

    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('drops a pending press when the area unmounts', async () => {
    const onOpenChange = vi.fn()
    const { setProps } = await render(<Area rootProps={{ onOpenChange }} />)

    await pointer('pointerdown', trigger())
    await setProps({ showTrigger: false })
    await tick(1000)

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(menu()).toBe(null)
  })

  it('leaves the press alone when a child prevents its pointerdown', async () => {
    await render(<Area />)
    screen.getByTestId('child').addEventListener('pointerdown', (event) => event.preventDefault())

    await hold(screen.getByTestId('child'))
    await contextMenu(screen.getByTestId('child'), { pointerType: 'touch' })
    expect(menu()).toBe(null)

    await pointer('pointerup', trigger())
    await hold(trigger())
    expect(menu()).not.toBe(null)
  })

  it('leaves the press alone when onPointerDown skips the Base UI handler', async () => {
    const onPointerDown = vi.fn((event: any) => event.preventBaseUIHandler())
    await render(<Area triggerProps={{ onPointerDown }} />)

    await hold(trigger())
    await contextMenu(trigger(), { pointerType: 'touch' })

    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(menu()).toBe(null)

    await contextMenu(trigger(), { pointerType: 'mouse', button: 2 })
    expect(menu()).not.toBe(null)
  })

  it('opens only the inner menu of nested areas', async () => {
    await render(<Nested />)
    const inner = screen.getByTestId('inner')

    await pointer('pointerdown', inner)
    expect(inner).toHaveAttribute('data-pressing', '')
    expect(pressing()).toBe(null)
    await tick(500)

    expect(screen.queryByTestId('inner-menu')).not.toBe(null)
    expect(screen.queryByTestId('outer-menu')).toBe(null)
  })

  it('leaves the press to the outer area when the inner one is disabled', async () => {
    await render(<Nested innerDisabled />)

    await hold(screen.getByTestId('inner'))

    expect(screen.queryByTestId('outer-menu')).not.toBe(null)
    expect(screen.queryByTestId('inner-menu')).toBe(null)
  })

  it.skipIf(isJSDOM)('opens at the point the pointer went down', async () => {
    await render(<Area />)

    await hold(trigger(), { clientX: 150, clientY: 80 })

    const box = screen.getByTestId('positioner').getBoundingClientRect()
    expect(Math.abs(box.left - 150)).toBeLessThan(16)
    expect(Math.abs(box.top - 80)).toBeLessThan(16)
  })
})
