import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Accordion } from '../src/accordion'
import type { AccordionRootValueChangeEvent } from '../src/accordion'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <div hamurAccordionRoot data-testid="root" [value]="value()" [defaultValue]="defaultValue" [multiple]="multiple"
    [disabled]="disabled()" [keepMounted]="keepMounted" [hiddenUntilFound]="hiddenUntilFound"
    (valueChange)="onValueChange($event)">
    @for (item of items; track item) {
      <div hamurAccordionItem [value]="item" [attr.data-testid]="'item-' + item" [disabled]="item === disabledItem"
        (openChange)="onOpenChange(item, $event)">
        <h3 hamurAccordionHeader [attr.data-testid]="'header-' + item">
          <button hamurAccordionTrigger [attr.data-testid]="'trigger-' + item">Trigger {{ item }}</button>
        </h3>
        <div hamurAccordionPanel [attr.data-testid]="'panel-' + item">Panel {{ item }}</div>
      </div>
    }
  </div>
`

function create(
  options: {
    value?: string[]
    defaultValue?: string[]
    multiple?: boolean
    disabledItem?: string
    keepMounted?: boolean
    hiddenUntilFound?: boolean
    accept?: boolean
    cancelValue?: boolean
  } = {},
) {
  const onValueChange = vi.fn()
  const onOpenChange = vi.fn()
  @Component({ imports: [Accordion], template: TEMPLATE })
  class Host {
    items = ['a', 'b', 'c']
    value = signal<string[] | undefined>(options.value)
    defaultValue = options.defaultValue
    multiple = options.multiple ?? false
    disabled = signal(false)
    disabledItem = options.disabledItem
    keepMounted = options.keepMounted
    hiddenUntilFound = options.hiddenUntilFound
    onValueChange = (event: AccordionRootValueChangeEvent) => {
      onValueChange(event.value, event.details)
      if (options.cancelValue) {
        event.details.cancel()
      }
      // A controlled root takes the change when its parent does.
      if (options.accept) {
        this.value.set(event.value)
      }
    }
    onOpenChange = (item: string, event: { open: boolean; details: unknown }) =>
      onOpenChange(item, event.open, event.details)
  }
  return { Host, onValueChange, onOpenChange }
}

const trigger = (item: string) => screen.getByTestId(`trigger-${item}`)
const panel = (item: string) => screen.queryByTestId(`panel-${item}`)

describe('Accordion smoke', () => {
  it('wires the aria attributes between triggers and panels and opens the default items', async () => {
    const { Host } = create({ defaultValue: ['b'] })
    await render(Host)
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('a')).not.toHaveAttribute('aria-controls')
    expect(panel('a')).toBe(null)
    const open = panel('b')!
    expect(trigger('b')).toHaveAttribute('aria-expanded', 'true')
    expect(trigger('b')).toHaveAttribute('aria-controls', open.id)
    expect(open).toHaveAttribute('role', 'region')
    expect(open).toHaveAttribute('aria-labelledby', trigger('b').id)
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-open')
    expect(screen.getByTestId('item-a')).not.toHaveAttribute('data-open')
    expect(screen.getByTestId('header-b')).toHaveAttribute('data-open')
    expect(trigger('b')).toHaveAttribute('data-panel-open')
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-value')
    await waitFor(() => expect(screen.getByTestId('item-c')).toHaveAttribute('data-index', '2'))
    expect(open.style.getPropertyValue('--accordion-panel-height')).toBeDefined()
  })

  it('opens one item at a time, and closes it when pressed again', async () => {
    const { Host, onValueChange, onOpenChange } = create({ defaultValue: ['a'] })
    const { user } = await render(Host)
    await user.click(trigger('b'))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['b']])
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onOpenChange).toHaveBeenCalledWith('b', true, expect.anything())
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('b')).toHaveAttribute('aria-expanded', 'true')
    await user.click(trigger('b'))
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual([])
    expect(trigger('b')).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens several items with multiple', async () => {
    const { Host, onValueChange } = create({ multiple: true })
    const { user } = await render(Host)
    await user.click(trigger('a'))
    await user.click(trigger('c'))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'true')
    expect(trigger('c')).toHaveAttribute('aria-expanded', 'true')
    await user.click(trigger('a'))
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['c'])
  })

  it('keeps a controlled value until the parent takes the change', async () => {
    const { Host, onValueChange } = create({ value: ['a'] })
    const { user, component, flush } = await render(Host)
    await user.click(trigger('b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(trigger('b')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'true')
    component.value.set(['b'])
    await flush()
    expect(trigger('b')).toHaveAttribute('aria-expanded', 'true')
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not change when the change is canceled', async () => {
    const { Host } = create({ cancelValue: true })
    const { user } = await render(Host)
    await user.click(trigger('a'))
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'false')
  })

  it('reports one change per click when two clicks arrive before the parent value does', async () => {
    const { Host, onValueChange } = create({ value: [], accept: true, multiple: true })
    await render(Host)
    // Two clicks in one task: the second starts from the value the first one set.
    trigger('a').click()
    trigger('b').click()
    await waitFor(() => expect(trigger('b')).toHaveAttribute('aria-expanded', 'true'))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'b']])
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'true')
  })

  it('disables an item or the root, and does not open it', async () => {
    const { Host, onValueChange, onOpenChange } = create({ disabledItem: 'b' })
    const { user, component, flush } = await render(Host)
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-disabled')
    expect(trigger('b')).toBeDisabled()
    await user.click(trigger('b'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
    component.disabled.set(true)
    await flush()
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled')
    expect(trigger('a')).toBeDisabled()
    await user.click(trigger('a'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('toggles with Enter and Space from the keyboard', async () => {
    const { Host, onValueChange } = create({ multiple: true })
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    expect(trigger('a')).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(trigger('a')).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('[Tab][Space]')
    expect(trigger('b')).toHaveAttribute('aria-expanded', 'true')
    expect(onValueChange).toHaveBeenCalledTimes(2)
  })

  it('keeps closed panels in the document with keepMounted, hidden', async () => {
    const { Host } = create({ keepMounted: true })
    await render(Host)
    expect(panel('a')).toHaveAttribute('hidden')
    expect(panel('a')).toHaveAttribute('data-closed')
  })

  it('keeps closed panels with hiddenUntilFound, hidden until found', async () => {
    const { Host } = create({ hiddenUntilFound: true })
    await render(Host)
    expect(panel('a')).toHaveAttribute('hidden', 'until-found')
  })

  it('lets a panel override the root keepMounted', async () => {
    @Component({
      imports: [Accordion],
      template: `<div hamurAccordionRoot [keepMounted]="true">
        <div hamurAccordionItem value="a">
          <h3 hamurAccordionHeader><button hamurAccordionTrigger>A</button></h3>
          <div hamurAccordionPanel [keepMounted]="false" data-testid="panel">Panel</div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.queryByTestId('panel')).toBe(null)
  })

  it('throws a descriptive error outside the root and the item', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Accordion],
      template: `<div hamurAccordionItem></div>`,
    })
    class OutsideRoot {}
    @Component({
      imports: [Accordion],
      template: `<div hamurAccordionRoot><h3 hamurAccordionHeader></h3></div>`,
    })
    class OutsideItem {}
    try {
      await expect(render(OutsideRoot)).rejects.toThrow(
        'Base UI: AccordionRootContext is missing. Accordion parts must be placed within <Accordion.Root>.',
      )
      await expect(render(OutsideItem)).rejects.toThrow(
        'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('lets a consumer handler on the trigger call preventBaseUIHandler on mouseup', async () => {
    @Component({
      imports: [Accordion],
      template: `<div hamurAccordionRoot>
        <div hamurAccordionItem value="a">
          <h3 hamurAccordionHeader>
            <button
              hamurAccordionTrigger
              data-testid="trigger"
              (mouseup)="$any($event).preventBaseUIHandler()"
            >
              A
            </button>
          </h3>
          <div hamurAccordionPanel>Panel</div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(() => fireEvent.mouseUp(screen.getByTestId('trigger'))).not.toThrow()
  })
})

describe('Accordion item', () => {
  it.skipIf(isJSDOM)(
    'does not report hidden with open after the item has started opening',
    async () => {
      @Component({
        imports: [Accordion],
        template: `<div hamurAccordionRoot>
          <div hamurAccordionItem data-testid="item">
            <h3 hamurAccordionHeader><button hamurAccordionTrigger>Trigger</button></h3>
            <div hamurAccordionPanel>Panel</div>
          </div>
        </div>`,
      })
      class Host {}
      const { user } = await render(Host)
      const item = screen.getByTestId('item')
      // Every state the item renders: open and hidden at once would show as both attributes.
      const states: Array<{ open: boolean; hidden: boolean }> = []
      const observer = new MutationObserver(() => {
        states.push({
          open: item.hasAttribute('data-open'),
          hidden: item.hasAttribute('data-hidden'),
        })
      })
      observer.observe(item, { attributes: true })
      await user.click(screen.getByRole('button', { name: 'Trigger' }))
      observer.disconnect()
      expect(states.some((state) => state.open)).toBe(true)
      expect(states.some((state) => state.open && state.hidden)).toBe(false)
    },
  )
})
