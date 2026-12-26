import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import * as GridListModule from '@base-ui/react/grid-list'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { perform, reasons, settle, tick, useWarningClock, values } from '../neutral/timing'
import {
  Page,
  Row,
  SwipeActions,
  byId,
  click,
  drag,
  focus,
  offset,
  ported,
  press,
  swipe,
  useWidths,
} from './fixtures'

const GridList = (GridListModule as Record<string, any>).GridList

const root = () => byId('row')
const content = () => byId('row-content')
const link = () => byId('row-link')
const more = () => byId('row-more')
const archive = () => byId('row-archive')
const remove = () => byId('row-delete')

describe.skipIf(!ported)('<SwipeActions />', () => {
  const { render, renderToString } = createRenderer()
  useWidths()

  describe('markup', () => {
    it('renders buttons for the actions and adds no role to the row', async () => {
      await render(<Page />)

      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      expect(content().tagName).toBe('DIV')
      expect(byId('row-end')).not.toHaveAttribute('role')
      for (const element of [byId('row-pin'), archive(), remove(), more()]) {
        expect(element.tagName).toBe('BUTTON')
        expect(element).toHaveAttribute('type', 'button')
      }
    })

    it('keeps the covered actions reachable by Tab and by assistive technology', async () => {
      const { user } = await render(<Page start={false} />)

      for (const element of [byId('row-end'), archive(), remove()]) {
        expect(element).not.toHaveAttribute('inert')
        expect(element).not.toHaveAttribute('aria-hidden')
        expect(element).not.toHaveAttribute('hidden')
      }
      await focus(more())
      await user.tab()
      expect(archive()).toHaveFocus()
    })

    it('leaves vertical panning to the browser and sideways drags to the row', async () => {
      await render(<Page />)

      expect(content().style.touchAction).toBe('pan-y pinch-zoom')
      expect(content()).toHaveAttribute('data-base-ui-swipe-ignore', 'x')
    })
  })

  describe('prop: defaultOpenSide', () => {
    it('writes the open side on every part that shows it', async () => {
      await render(<Page rootProps={{ defaultOpenSide: 'end' }} />)

      expect(root()).toHaveAttribute('data-open', 'end')
      expect(content()).toHaveAttribute('data-open', 'end')
      expect(byId('row-end')).toHaveAttribute('data-open')
      expect(byId('row-end')).toHaveAttribute('data-side', 'end')
      expect(byId('row-start')).not.toHaveAttribute('data-open')
      expect(more()).toHaveAttribute('data-open')
      expect(more()).toHaveAttribute('aria-expanded', 'true')
      expect(more()).toHaveAttribute('aria-controls', byId('row-end').id)
      expect(offset()).toBe('-160px')
      expect(root().style.getPropertyValue('--swipe-actions-size')).toBe('160px')
      expect(root().style.getPropertyValue('--swipe-actions-progress')).toBe('1')
    })

    it('uncovers the start side', async () => {
      await render(<Page rootProps={{ defaultOpenSide: 'start' }} />)

      expect(offset()).toBe('80px')
    })

    it('mirrors the offset right to left and keeps the logical side', async () => {
      const onOpenSideChange = vi.fn()
      await render(
        <div dir="rtl" style={{ direction: 'rtl' }}>
          <Page rootProps={{ onOpenSideChange }} />
        </div>,
      )

      await swipe(link(), 100)

      expect(values(onOpenSideChange)).toEqual(['end'])
      expect(offset()).toBe('160px')
    })
  })

  describe('swipe', () => {
    it('follows the pointer and opens past half of the side', async () => {
      const onOpenSideChange = vi.fn()
      await render(<Page rootProps={{ onOpenSideChange }} />)

      const gesture = await drag(link(), [-50, -100])
      expect(root()).toHaveAttribute('data-swiping')
      expect(offset()).toBe('-100px')
      expect(onOpenSideChange).not.toHaveBeenCalled()
      await gesture.release()

      expect(root()).not.toHaveAttribute('data-swiping')
      expect(offset()).toBe('-160px')
      expect(values(onOpenSideChange)).toEqual(['end'])
      expect(reasons(onOpenSideChange)).toEqual(['swipe'])
    })

    it('goes back when released before half', async () => {
      await render(<Page />)

      const gesture = await drag(link(), [-40, -70])
      expect(offset()).toBe('-70px')
      await gesture.release()

      expect(root()).not.toHaveAttribute('data-open')
      expect(offset()).toBe('0px')
    })

    it('closes an open row without reaching the other side in one gesture', async () => {
      await render(<Page rootProps={{ defaultOpenSide: 'start' }} />)

      await swipe(link(), -300)

      expect(root()).not.toHaveAttribute('data-open')
    })

    it('leaves a press that goes down first to the scroll', async () => {
      await render(<Page />)

      const gesture = await drag(link(), [-4], { dy: 30 })
      await gesture.release()

      expect(root()).not.toHaveAttribute('data-open')
      expect(offset()).toBe('0px')
    })

    it('goes back when the browser takes the pointer', async () => {
      await render(<Page />)

      const gesture = await drag(link(), [-60, -120])
      expect(offset()).toBe('-120px')
      await gesture.cancel()

      expect(root()).not.toHaveAttribute('data-open')
      expect(root()).not.toHaveAttribute('data-swiping')
      expect(offset()).toBe('0px')
    })

    it('does not start on a text field', async () => {
      await render(<Page />)

      await swipe(byId('row-input'), -120)

      expect(root()).not.toHaveAttribute('data-open')
    })

    it('leaves a touch at the edge of the screen to the browser, not a mouse', async () => {
      await render(<Page />)

      await swipe(link(), 100, { from: 5 })
      expect(root()).not.toHaveAttribute('data-open')

      await swipe(link(), 100, { from: 5, pointerType: 'mouse' })
      expect(root()).toHaveAttribute('data-open', 'start')
    })

    it('goes back when the change is canceled', async () => {
      await render(
        <Page rootProps={{ onOpenSideChange: (_: unknown, details: any) => details.cancel() }} />,
      )

      await swipe(link(), -120)

      expect(root()).not.toHaveAttribute('data-open')
      expect(offset()).toBe('0px')
    })
  })

  describe('prop: openSide', () => {
    it('follows the app and reports a swipe without applying it', async () => {
      const onOpenSideChange = vi.fn()
      const { setProps } = await render(
        <Controlled openSide={null} onOpenSideChange={onOpenSideChange} />,
      )

      await swipe(link(), -120)
      expect(values(onOpenSideChange)).toEqual(['end'])
      expect(root()).not.toHaveAttribute('data-open')
      expect(offset()).toBe('0px')

      await setProps({ openSide: 'end' })
      expect(root()).toHaveAttribute('data-open', 'end')
      expect(offset()).toBe('-160px')
    })

    it.each([
      { name: 'it keeps openSide', rootProps: { openSide: null }, cancels: false },
      { name: 'it cancels the change', rootProps: {}, cancels: true },
    ])('takes focus past the actions the app keeps covered: $name', async (declines) => {
      const onOpenSideChange = vi.fn((_: unknown, details: any) => {
        if (declines.cancels) details.cancel()
      })
      await render(<Page rootProps={{ ...declines.rootProps, onOpenSideChange }} />)
      await focus(more())

      await focus(archive())
      await settle()

      expect(reasons(onOpenSideChange)).toEqual(['focus-in'])
      expect(root()).not.toHaveAttribute('data-open')
      await vi.waitFor(() => expect(byId('after')).toHaveFocus())
    })

    it('keeps the focus on an action, and moves it for the Trigger, as the app opens the row', async () => {
      const { user } = await render(<Held />)
      await focus(archive())
      await settle()
      expect(root()).toHaveAttribute('data-open', 'end')
      expect(archive()).toHaveFocus()

      await focus(byId('after'))
      await settle()
      expect(root()).not.toHaveAttribute('data-open')

      await user.click(more())
      await settle()
      expect(root()).toHaveAttribute('data-open', 'end')
      await vi.waitFor(() => expect(archive()).toHaveFocus())
    })
  })

  describe('clicks', () => {
    it('takes the click that ends a swipe, and keeps the next one', async () => {
      const onClick = vi.fn()
      await render(
        <div onClick={onClick}>
          <Page />
        </div>,
      )

      await swipe(link(), -120)
      expect(await click(link())).toBe(false)
      expect(onClick).not.toHaveBeenCalled()

      await click(byId('after'))
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps the click of a press that did not move', async () => {
      const onClick = vi.fn()
      await render(
        <div onClick={onClick}>
          <Page />
        </div>,
      )

      const gesture = await drag(link(), [])
      await gesture.release()
      await click(link())

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps a click made without a pointer after a swipe', async () => {
      const onClick = vi.fn()
      await render(
        <div onClick={onClick}>
          <Page />
        </div>,
      )

      await swipe(link(), -120)
      await click(link(), 0)

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('closes an open row on a press on its Content, which does nothing else', async () => {
      const onOpenSideChange = vi.fn()
      const onClick = vi.fn()
      await render(
        <div onClick={onClick}>
          <Page rootProps={{ defaultOpenSide: 'end', onOpenSideChange }} />
        </div>,
      )

      const gesture = await drag(link(), [])
      await gesture.release()
      await click(link())

      expect(root()).not.toHaveAttribute('data-open')
      expect(reasons(onOpenSideChange)).toEqual(['outside-press'])
      expect(onClick).not.toHaveBeenCalled()
    })
  })

  describe('prop: fullSwipe', () => {
    it('arms past the threshold, disarms on the way back and clicks the action once', async () => {
      const onClick = vi.fn()
      await render(<Page deleteProps={{ fullSwipe: true, onClick }} />)

      const back = await drag(link(), [-150, -300, -200])
      expect(root()).not.toHaveAttribute('data-full-swipe')
      await back.release()
      expect(onClick).not.toHaveBeenCalled()
      await perform(() => archive().focus())
      await press(archive(), 'Escape')

      const gesture = await drag(link(), [-150, -300])
      expect(root()).toHaveAttribute('data-full-swipe', 'end')
      expect(byId('row-end')).toHaveAttribute('data-full-swipe')
      expect(remove()).toHaveAttribute('data-full-swipe')
      expect(archive()).not.toHaveAttribute('data-full-swipe')
      expect(onClick).not.toHaveBeenCalled()
      await gesture.release()

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(root()).not.toHaveAttribute('data-full-swipe')
      expect(root()).not.toHaveAttribute('data-open')
    })

    it('runs nothing when the pointer is canceled', async () => {
      const onClick = vi.fn()
      await render(<Page deleteProps={{ fullSwipe: true, onClick }} />)

      const gesture = await drag(link(), [-150, -300])
      expect(root()).toHaveAttribute('data-full-swipe', 'end')
      await gesture.cancel()

      expect(onClick).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-full-swipe')
    })

    it('arms by the Root fullSwipeThreshold', async () => {
      await render(
        <Page rootProps={{ fullSwipeThreshold: 0.9 }} deleteProps={{ fullSwipe: true }} />,
      )

      const gesture = await drag(link(), [-150, -300])

      expect(root()).not.toHaveAttribute('data-full-swipe')
      await gesture.cancel()
    })
  })

  describe('prop: closeOnClick', () => {
    it('closes after a click on an action', async () => {
      const onOpenSideChange = vi.fn()
      await render(<Page rootProps={{ defaultOpenSide: 'end', onOpenSideChange }} />)

      await click(archive())

      expect(root()).not.toHaveAttribute('data-open')
      expect(reasons(onOpenSideChange)).toEqual(['item-press'])
    })

    it('stays open when it is false', async () => {
      await render(
        <Page rootProps={{ defaultOpenSide: 'end' }} archiveProps={{ closeOnClick: false }} />,
      )

      await click(archive())

      expect(root()).toHaveAttribute('data-open', 'end')
    })
  })

  describe('trigger', () => {
    it('opens its side, moves focus to the first action, and closes', async () => {
      const onOpenSideChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onOpenSideChange }} />)

      expect(more()).toHaveAttribute('aria-expanded', 'false')
      await user.click(more())
      expect(root()).toHaveAttribute('data-open', 'end')
      expect(archive()).toHaveFocus()

      await user.click(more())
      expect(root()).not.toHaveAttribute('data-open')
      expect(reasons(onOpenSideChange)).toEqual(['trigger-press', 'trigger-press'])
    })

    it('opens the start side with side', async () => {
      const { user } = await render(<Page trigger={{ side: 'start' }} />)

      await user.click(more())

      expect(root()).toHaveAttribute('data-open', 'start')
      expect(byId('row-pin')).toHaveFocus()
    })
  })

  describe('focus and dismissal', () => {
    it('opens the side of an action that gets focus', async () => {
      const onOpenSideChange = vi.fn()
      await render(<Page rootProps={{ onOpenSideChange }} />)

      await focus(byId('row-pin'))
      expect(root()).toHaveAttribute('data-open', 'start')
      await focus(remove())
      expect(root()).toHaveAttribute('data-open', 'end')
      expect(reasons(onOpenSideChange)).toEqual(['focus-in', 'focus-in'])
    })

    it('leaves a composing Escape to the input', async () => {
      await render(<Page />)
      await focus(archive())
      expect(composingKey(archive(), 'Escape')).toBe(true)
      expect(root()).toHaveAttribute('data-open')
    })

    it('closes on Escape inside, keeps the key, and moves focus to the Trigger', async () => {
      const onKeyDown = vi.fn()
      const onOpenSideChange = vi.fn()
      await render(
        <div onKeyDown={onKeyDown}>
          <Page rootProps={{ onOpenSideChange }} />
        </div>,
      )
      await focus(archive())

      expect(await press(archive(), 'Escape')).toBe(false)

      expect(root()).not.toHaveAttribute('data-open')
      expect(more()).toHaveFocus()
      expect(onKeyDown).not.toHaveBeenCalled()
      expect(reasons(onOpenSideChange).at(-1)).toBe('escape-key')

      expect(await press(more(), 'Escape')).toBe(true)
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    })

    it('closes on a press outside', async () => {
      const onOpenSideChange = vi.fn()
      await render(<Page rootProps={{ defaultOpenSide: 'end', onOpenSideChange }} />)

      const gesture = await drag(byId('after'), [])
      await gesture.release()

      expect(root()).not.toHaveAttribute('data-open')
      expect(reasons(onOpenSideChange)).toEqual(['outside-press'])
    })

    it('leaves one row open: a press on another closes the first', async () => {
      await render(
        <Page>
          <Row id="first" rootProps={{ defaultOpenSide: 'end' }} />
          <Row id="second" />
        </Page>,
      )

      await swipe(byId('second-link'), -120)

      expect(byId('first')).not.toHaveAttribute('data-open')
      expect(byId('second')).toHaveAttribute('data-open', 'end')
    })

    it('closes when focus leaves the row and leaves the focus where it went', async () => {
      const onOpenSideChange = vi.fn()
      await render(<Page rootProps={{ onOpenSideChange }} />)
      await focus(archive())

      await focus(byId('after'))

      expect(root()).not.toHaveAttribute('data-open')
      expect(byId('after')).toHaveFocus()
      expect(reasons(onOpenSideChange).at(-1)).toBe('focus-out')
    })

    it('leaves one row open: focus on an action of another closes the first', async () => {
      const onOpenSideChange = vi.fn()
      await render(
        <Page>
          <Row id="first" rootProps={{ defaultOpenSide: 'end', onOpenSideChange }} />
          <Row id="second" />
        </Page>,
      )

      await focus(byId('second-archive'))

      expect(byId('first')).not.toHaveAttribute('data-open')
      expect(byId('second')).toHaveAttribute('data-open', 'end')
      expect(byId('second-archive')).toHaveFocus()
      expect(reasons(onOpenSideChange)).toEqual(['focus-out'])
    })

    it('closes when focus moves to the Trigger of the covered side', async () => {
      await render(<Page />)
      await focus(byId('row-pin'))
      expect(root()).toHaveAttribute('data-open', 'start')

      await focus(more())

      expect(root()).not.toHaveAttribute('data-open')
      expect(more()).toHaveFocus()
    })

    it('closes when focus moves to the Content, not when it moves to the Trigger', async () => {
      await render(<Page />)
      await focus(archive())

      await focus(more())
      expect(root()).toHaveAttribute('data-open', 'end')
      await focus(link())
      expect(root()).not.toHaveAttribute('data-open')
    })

    it('moves focus to the Root when it closes a row without a Trigger', async () => {
      const actionsRef = { current: null as any }
      await render(<Page trigger={null} rootProps={{ actionsRef }} />)
      await focus(archive())

      await perform(() => actionsRef.current.close())

      expect(root()).toHaveFocus()
    })
  })

  describe('prop: actionsRef', () => {
    it('opens and closes the row with reason imperative-action and moves no focus', async () => {
      const actionsRef = { current: null as any }
      const onOpenSideChange = vi.fn()
      await render(<Page rootProps={{ actionsRef, onOpenSideChange }} />)

      await perform(() => actionsRef.current.open('start'))
      expect(root()).toHaveAttribute('data-open', 'start')
      expect(document.body).toHaveFocus()
      await perform(() => actionsRef.current.open())
      expect(root()).toHaveAttribute('data-open', 'end')
      await perform(() => actionsRef.current.close())

      expect(root()).not.toHaveAttribute('data-open')
      expect(reasons(onOpenSideChange)).toEqual([
        'imperative-action',
        'imperative-action',
        'imperative-action',
      ])
    })
  })

  describe('prop: onOpenSideChangeComplete', () => {
    it('is called once the row settled at the new side', async () => {
      const onOpenSideChangeComplete = vi.fn()
      const { user } = await render(<Page rootProps={{ onOpenSideChangeComplete }} />)

      expect(onOpenSideChangeComplete).not.toHaveBeenCalled()
      await user.click(more())
      await settle()

      await vi.waitFor(() => expect(values(onOpenSideChangeComplete)).toEqual(['end']))
    })
  })

  describe('prop: disabled', () => {
    it('returns to rest when disabled mid-drag', async () => {
      const onOpenSideChange = vi.fn()
      const { setProps } = await render(<Page rootProps={{ onOpenSideChange }} />)
      const gesture = await drag(link(), [-50, -100])
      expect(root()).toHaveAttribute('data-swiping')
      await setProps({ rootProps: { disabled: true, onOpenSideChange } })
      await gesture.release()
      expect(onOpenSideChange).not.toHaveBeenCalled()
      expect(offset()).toBe('0px')
      expect(root()).not.toHaveAttribute('data-swiping')
    })

    it('takes no swipe and disables the buttons', async () => {
      await render(<Page rootProps={{ disabled: true }} />)

      expect(root()).toHaveAttribute('data-disabled')
      expect(content().style.touchAction).toBe('')
      for (const element of [byId('row-pin'), archive(), remove(), more()]) {
        expect(element).toBeDisabled()
        expect(element).toHaveAttribute('data-disabled')
      }
      await swipe(link(), -120)
      expect(root()).not.toHaveAttribute('data-open')
    })

    it('disables one action alone', async () => {
      await render(<Page archiveProps={{ disabled: true }} />)

      expect(archive()).toBeDisabled()
      expect(remove()).not.toBeDisabled()
    })
  })

  describe.skipIf(GridList == null)('in a GridList', () => {
    function List(props: { onAction: () => void }) {
      return (
        <GridList.Root aria-label="Files">
          <GridList.Item value="report" data-testid="item" onAction={props.onAction}>
            <GridList.ItemContent>
              <Row />
            </GridList.ItemContent>
          </GridList.Item>
        </GridList.Root>
      )
    }

    it('runs no row action for the click that ends a swipe', async () => {
      const onAction = vi.fn()
      await render(
        <Page>
          <List onAction={onAction} />
        </Page>,
      )

      await swipe(content(), -120)
      await click(content())

      expect(root()).toHaveAttribute('data-open', 'end')
      expect(onAction).not.toHaveBeenCalled()
    })

    it('closes on the first Escape and returns to the row on the second', async () => {
      const { user } = await render(
        <Page>
          <List onAction={() => {}} />
        </Page>,
      )
      await focus(archive())

      await user.keyboard('{Escape}')
      expect(root()).not.toHaveAttribute('data-open')
      expect(more()).toHaveFocus()

      await user.keyboard('{Escape}')
      expect(byId('item')).toHaveFocus()
    })
  })

  describe('server rendering', () => {
    it('renders every button, the open side and no aria-controls', async () => {
      const { container } = await renderToString(<Page rootProps={{ defaultOpenSide: 'end' }} />)

      const row = container.querySelector('.swipe-test-root') as HTMLElement
      expect(row).toHaveAttribute('data-open', 'end')
      expect(row.querySelectorAll('button')).toHaveLength(4)
      const trigger = screen.getByRole('button', { name: 'More actions for Report.pdf' })
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(row.querySelector('[inert], [aria-hidden]')).toBe(null)
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    it('warns for an action without a name and for two fullSwipe actions of a side', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await render(
        <SwipeActions.Root>
          <SwipeActions.Actions>
            <SwipeActions.Action fullSwipe />
            <SwipeActions.Action fullSwipe>Delete</SwipeActions.Action>
          </SwipeActions.Actions>
        </SwipeActions.Root>,
      )
      await tick(1)

      const messages = warn.mock.calls.map((call) => String(call[0])).join('\n')
      expect(messages).toContain('has no accessible name')
      expect(messages).toContain('more than one Action of a side has `fullSwipe`')
    })

    it('does not warn for named actions with one fullSwipe', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await render(<Page deleteProps={{ fullSwipe: true }} />)
      await tick(1)

      expect(warn).not.toHaveBeenCalled()
    })
  })
})

function Held() {
  const [openSide, setOpenSide] = React.useState<'start' | 'end' | null>(null)
  return <Page rootProps={{ openSide, onOpenSideChange: setOpenSide }} />
}

function Controlled(props: { openSide: 'start' | 'end' | null; onOpenSideChange: () => void }) {
  return <Page rootProps={props} />
}
