import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Stepper } from '../src/stepper'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )

const STEPS = ['shipping', 'payment', 'review']

const stepper = (
  rootProps: Record<string, unknown> = {},
  itemProps: Record<string, Record<string, unknown>> = {},
  extras: VNode[] = [],
  panelProps: Record<string, Record<string, unknown>> = {},
) =>
  h(Stepper.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(Stepper.List, { 'data-testid': 'list', 'aria-label': 'Checkout' }, () =>
      STEPS.map((value) =>
        h(
          Stepper.Item,
          { key: value, value, 'data-testid': `item-${value}`, ...itemProps[value] },
          () => [
            h(Stepper.Trigger, { 'data-testid': `step-${value}` }, () => [
              h(Stepper.Indicator, { 'data-testid': `indicator-${value}` }),
              h(Stepper.Title, { 'data-testid': `title-${value}` }, () => value),
              h(
                Stepper.Description,
                { 'data-testid': `description-${value}` },
                () => `About ${value}`,
              ),
            ]),
            h(Stepper.Separator, { 'data-testid': `separator-${value}` }),
          ],
        ),
      ),
    ),
    ...STEPS.map((value) =>
      h(
        Stepper.Panel,
        { key: value, value, 'data-testid': `panel-${value}`, ...panelProps[value] },
        () => `${value} details`,
      ),
    ),
    h(Stepper.Previous, { 'data-testid': 'previous' }, () => 'Back'),
    h(Stepper.Next, { 'data-testid': 'next' }, () => 'Continue'),
    h(Stepper.Value, { 'data-testid': 'value' }),
    ...extras,
  ])

describe('Stepper: the idioms of the Stepper before the primitive', () => {
  it('renders the Root, the status region after it, the list pattern and the attributes of each part', async () => {
    const container = mount(() => stepper({ defaultValue: 'payment' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.getAttribute('data-pattern')).toBe('list')
    expect(root.hasAttribute('data-linear')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')

    const list = byId(container, 'list')
    expect(list.tagName).toBe('OL')
    expect(list.hasAttribute('role')).toBe(false)
    expect(list.getAttribute('aria-label')).toBe('Checkout')
    expect(byId(container, 'item-payment').tagName).toBe('LI')
    expect(byId(container, 'item-payment').hasAttribute('aria-current')).toBe(false)

    const trigger = byId(container, 'step-payment') as HTMLButtonElement
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.type).toBe('button')
    expect(trigger.getAttribute('aria-current')).toBe('step')
    expect(byId(container, 'step-shipping').hasAttribute('aria-current')).toBe(false)
    expect(trigger.getAttribute('aria-labelledby')).toBe(byId(container, 'title-payment').id)
    expect(trigger.getAttribute('aria-describedby')).toBe(byId(container, 'description-payment').id)
    expect(trigger.id).not.toBe('')

    expect(byId(container, 'indicator-payment').textContent).toBe('2')
    expect(byId(container, 'indicator-payment').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'title-payment').textContent).toBe('payment')
    expect(byId(container, 'separator-payment').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'item-payment').getAttribute('data-index')).toBe('1')
    expect(byId(container, 'item-payment').hasAttribute('data-current')).toBe(true)
    expect(byId(container, 'item-shipping').hasAttribute('data-current')).toBe(false)

    const panel = byId(container, 'panel-payment')
    expect(panel.getAttribute('role')).toBe('group')
    expect(panel.getAttribute('aria-labelledby')).toBe(byId(container, 'title-payment').id)
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(byId(container, 'panel-shipping').hasAttribute('hidden')).toBe(true)
    expect(byId(container, 'panel-shipping').hasAttribute('inert')).toBe(true)
    expect(byId(container, 'value').textContent).toBe('Step 2 of 3')
  })

  it('renders a tablist with tabs and panels, and moves focus with the arrow keys', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      stepper({ pattern: 'tabs', defaultValue: 'shipping', linear: false, onValueChange }),
    )
    await settle()
    expect(byId(container, 'list').getAttribute('role')).toBe('tablist')
    const shipping = byId(container, 'step-shipping')
    const payment = byId(container, 'step-payment')
    expect(shipping.getAttribute('role')).toBe('tab')
    expect(shipping.getAttribute('aria-selected')).toBe('true')
    expect(payment.getAttribute('aria-selected')).toBe('false')
    expect(shipping.getAttribute('aria-controls')).toBe(byId(container, 'panel-shipping').id)
    expect(shipping.tabIndex).toBe(0)
    expect(payment.tabIndex).toBe(-1)
    expect(byId(container, 'panel-shipping').getAttribute('role')).toBe('tabpanel')

    shipping.focus()
    key(shipping, 'ArrowRight')
    await settle()
    expect(document.activeElement).toBe(payment)
    expect(onValueChange).not.toHaveBeenCalled()
    key(payment, 'Enter')
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('payment')
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(payment.getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'panel-payment').hasAttribute('hidden')).toBe(false)
  })

  it('moves with Next and Previous, calls valueChange then update:value, and keeps a canceled step', async () => {
    const value = ref<unknown>('shipping')
    const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) => {
      if (_value === 'review') details.cancel()
    })
    const container = mount(() =>
      stepper({
        value: value.value,
        onValueChange,
        'onUpdate:value': (next: unknown) => (value.value = next),
      }),
    )
    await settle()
    byId(container, 'next').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('payment')
    expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
    expect(value.value).toBe('payment')
    expect(byId(container, 'step-payment').getAttribute('aria-current')).toBe('step')
    byId(container, 'next').click()
    await settle()
    expect(value.value).toBe('payment')
    byId(container, 'previous').click()
    await settle()
    expect(value.value).toBe('shipping')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('previous-press')
  })

  it('follows a controlled value the parent changes, and holds it when the parent does not', async () => {
    const value = ref<unknown>('shipping')
    const container = mount(() => stepper({ value: value.value }))
    await settle()
    byId(container, 'next').click()
    await settle()
    expect(byId(container, 'step-shipping').getAttribute('aria-current')).toBe('step')
    value.value = 'payment'
    await settle()
    expect(byId(container, 'step-payment').getAttribute('aria-current')).toBe('step')
    expect(byId(container, 'panel-payment').hasAttribute('hidden')).toBe(false)
  })

  it('sets aria-disabled, not disabled, on Next and Previous at their bounds and keeps them focusable', async () => {
    const container = mount(() => stepper({ defaultValue: 'shipping' }))
    await settle()
    const previous = byId(container, 'previous') as HTMLButtonElement
    const next = byId(container, 'next') as HTMLButtonElement
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    expect(previous.disabled).toBe(false)
    expect(previous.getAttribute('data-orientation')).toBe('horizontal')
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    previous.focus()
    expect(document.activeElement).toBe(previous)
    previous.click()
    await settle()
    expect(byId(container, 'step-shipping').getAttribute('aria-current')).toBe('step')
  })

  it('takes the boolean shorthand of completed, invalid and optional, and appends the state to the Title', async () => {
    const container = mount(() =>
      stepper(
        { defaultValue: 'payment' },
        { shipping: { completed: '' }, payment: { invalid: '' }, review: { optional: '' } },
      ),
    )
    await settle()
    expect(byId(container, 'item-shipping').hasAttribute('data-completed')).toBe(true)
    expect(byId(container, 'title-shipping').textContent).toBe('shipping, completed')
    expect(byId(container, 'item-payment').hasAttribute('data-invalid')).toBe(true)
    expect(byId(container, 'title-payment').textContent).toBe('payment, error')
    expect(byId(container, 'item-review').hasAttribute('data-optional')).toBe(true)
    expect(byId(container, 'title-review').textContent).toBe('review, optional')
  })

  it('refuses a forward move out of an invalid step with linear, and allows it without', async () => {
    const onValueChange = vi.fn()
    const linear = ref(true)
    const container = mount(() =>
      stepper(
        { defaultValue: 'shipping', linear: linear.value, onValueChange },
        { shipping: { invalid: true } },
      ),
    )
    await settle()
    byId(container, 'next').click()
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId(container, 'step-shipping').getAttribute('aria-current')).toBe('step')
    linear.value = false
    await settle()
    byId(container, 'next').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('payment')
  })

  it('skips a disabled Item and blocks its Trigger with aria-disabled', async () => {
    const container = mount(() =>
      stepper({ defaultValue: 'shipping', linear: false }, { payment: { disabled: true } }),
    )
    await settle()
    const payment = byId(container, 'step-payment')
    expect(payment.getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'item-payment').hasAttribute('data-disabled')).toBe(true)
    byId(container, 'next').click()
    await settle()
    expect(byId(container, 'step-review').getAttribute('aria-current')).toBe('step')
  })

  it('calls the Indicator and Value slots with the step state and the values', async () => {
    const container = mount(() =>
      h(Stepper.Root, { defaultValue: 'payment', linear: false }, () => [
        h(Stepper.List, { 'aria-label': 'Checkout' }, () =>
          STEPS.map((value) =>
            h(Stepper.Item, { key: value, value }, () =>
              h(Stepper.Trigger, null, () => [
                h(
                  Stepper.Indicator,
                  { 'data-testid': `indicator-${value}` },
                  {
                    default: (state: { index: number; current: boolean }) =>
                      `#${state.index}${state.current ? '!' : ''}`,
                  },
                ),
                h(Stepper.Title, null, () => value),
              ]),
            ),
          ),
        ),
        h(
          Stepper.Value,
          { 'data-testid': 'value' },
          {
            default: (values: { index: number; count: number; value: unknown; title: string }) =>
              `${values.index}/${values.count} ${String(values.value)} ${values.title}`,
          },
        ),
      ]),
    )
    await settle()
    expect(byId(container, 'indicator-shipping').textContent).toBe('#0')
    expect(byId(container, 'indicator-payment').textContent).toBe('#1!')
    expect(byId(container, 'value').textContent).toBe('2/3 payment payment')
  })

  it('exposes next, previous and validate through a { current } actionsRef', async () => {
    const actions = { current: null } as { current: null | Record<string, () => boolean> }
    const container = mount(() => stepper({ defaultValue: 'shipping', actionsRef: actions }))
    await settle()
    expect(actions.current).not.toBeNull()
    expect(actions.current!.validate()).toBe(true)
    expect(actions.current!.next()).toBe(true)
    await settle()
    expect(byId(container, 'step-payment').getAttribute('aria-current')).toBe('step')
    expect(actions.current!.previous()).toBe(true)
    await settle()
    expect(byId(container, 'step-shipping').getAttribute('aria-current')).toBe('step')
  })

  it('renders links with getStepHref in the list pattern, and a blocked link as role link', async () => {
    const container = mount(() =>
      stepper(
        { defaultValue: 'shipping', getStepHref: (value: string) => `#${value}` },
        { review: { disabled: true } },
      ),
    )
    await settle()
    const payment = byId(container, 'step-payment') as HTMLAnchorElement
    expect(payment.tagName).toBe('A')
    expect(payment.getAttribute('href')).toBe('#payment')
    expect(byId(container, 'step-shipping').getAttribute('aria-current')).toBe('step')
    const review = byId(container, 'step-review')
    expect(review.getAttribute('role')).toBe('link')
    expect(review.getAttribute('aria-disabled')).toBe('true')
    expect(review.hasAttribute('href')).toBe(false)
  })

  it('unmounts a Panel with keepMounted false while its step is not current', async () => {
    const container = mount(() =>
      stepper({ defaultValue: 'shipping' }, {}, [], {
        payment: { keepMounted: false },
        review: { keepMounted: false },
      }),
    )
    await settle()
    expect(byId(container, 'panel-shipping')).not.toBeNull()
    expect(byId(container, 'panel-payment')).toBeNull()
    byId(container, 'next').click()
    await settle()
    expect(byId(container, 'panel-payment')).not.toBeNull()
  })

  it('focuses the element a Vue ref, a { current } object or a function names after a move from inside', async () => {
    const vueRef = ref<HTMLElement | null>(null)
    const plain = { current: null as HTMLElement | null }
    let functional: HTMLElement | null = null
    const container = mount(() =>
      h('div', [
        stepper({ defaultValue: 'shipping', linear: false }, {}, [], {
          payment: { initialFocus: vueRef },
          review: { initialFocus: plain },
          shipping: { initialFocus: () => functional },
        }),
        h('input', { 'data-testid': 'ref-target', ref: vueRef }),
        h('input', {
          'data-testid': 'plain-target',
          ref: (el: unknown) => (plain.current = el as HTMLElement | null),
        }),
        h('input', {
          'data-testid': 'function-target',
          ref: (el: unknown) => (functional = el as HTMLElement | null),
        }),
      ]),
    )
    await settle()
    byId(container, 'next').focus()
    byId(container, 'next').click()
    await settle()
    expect(document.activeElement).toBe(byId(container, 'ref-target'))
    byId(container, 'next').focus()
    byId(container, 'next').click()
    await settle()
    expect(document.activeElement).toBe(byId(container, 'plain-target'))
    byId(container, 'previous').focus()
    byId(container, 'previous').click()
    await settle()
    byId(container, 'previous').focus()
    byId(container, 'previous').click()
    await settle()
    expect(document.activeElement).toBe(byId(container, 'function-target'))
  })

  it('exposes the Root element as $el, and the Item and Panel elements through template refs', async () => {
    const root = ref<{ $el: HTMLElement } | null>(null)
    const item = ref<{ $el: HTMLElement } | null>(null)
    const panel = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(Stepper.Root, { ref: root, defaultValue: 'shipping', 'data-testid': 'root' }, () => [
        h(Stepper.List, { 'aria-label': 'Checkout' }, () =>
          h(Stepper.Item, { ref: item, value: 'shipping', 'data-testid': 'item' }, () => 'One'),
        ),
        h(Stepper.Panel, { ref: panel, value: 'shipping', 'data-testid': 'panel' }, () => 'Panel'),
      ]),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
    expect(item.value!.$el).toBe(byId(container, 'item'))
    expect(panel.value!.$el).toBe(byId(container, 'panel'))
  })

  it('writes class, className as a function of the state, style and a render function', async () => {
    const container = mount(() =>
      h(
        Stepper.Root,
        { defaultValue: 'shipping', class: 'a', style: { color: 'red' }, 'data-testid': 'root' },
        () => [
          h(Stepper.List, { 'aria-label': 'Checkout' }, () =>
            h(
              Stepper.Item,
              {
                value: 'shipping',
                'data-testid': 'item',
                className: (state: { current: boolean }) => (state.current ? 'is-current' : 'idle'),
              },
              () =>
                h(Stepper.Trigger, {
                  'data-testid': 'trigger',
                  nativeButton: false,
                  render: (props: Record<string, unknown>, state: { index: number }) =>
                    h('a', { ...props, 'data-index-seen': state.index }, 'Link'),
                }),
            ),
          ),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.classList.contains('a')).toBe(true)
    expect(root.style.color).toBe('red')
    const item = byId(container, 'item')
    expect(item.className).toBe('is-current')
    const trigger = byId(container, 'trigger')
    expect(trigger.tagName).toBe('A')
    expect(trigger.getAttribute('data-index-seen')).toBe('0')
  })

  it('throws for an Item part outside an Item and a part outside a Root, and warns for a Trigger outside an Item', async () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(Stepper.Next) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('StepperRootContext is missing')

    const second = document.createElement('div')
    document.body.append(second)
    const inner = createApp({
      render: () =>
        h(Stepper.Root, { defaultValue: 'a' }, () =>
          h(Stepper.List, { 'aria-label': 'Steps' }, () => h(Stepper.Title)),
        ),
    })
    inner.config.errorHandler = (error) => void errors.push(error)
    inner.mount(second)
    cleanups.push(() => (inner.unmount(), second.remove()))
    expect(String(errors[1])).toContain('StepperItemContext is missing')

    const lone = mount(() =>
      h(Stepper.Root, { defaultValue: 'a' }, () => [
        h(Stepper.List, { 'aria-label': 'Steps' }, () =>
          h(Stepper.Trigger, { 'data-testid': 'lone' }, () => 'Lone'),
        ),
      ]),
    )
    await settle()
    expect((byId(lone, 'lone') as HTMLButtonElement).type).toBe('button')
    expect(logs.flatMap((log) => log.mock.calls).join(' ')).toContain('Stepper')
    for (const log of logs) log.mockClear()
  })

  it('falls back to the first enabled step for a value that matches none, reporting it', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      stepper({ defaultValue: 'nowhere', onValueChange }, { shipping: { disabled: true } }),
    )
    await settle()
    expect(byId(container, 'step-payment').getAttribute('aria-current')).toBe('step')
    expect(onValueChange.mock.calls[0][0]).toBe('payment')
    expect(logs.flatMap((log) => log.mock.calls).join(' ')).toContain('matches no <Stepper.Item>')
    for (const log of logs) log.mockClear()
  })

  it('disables the Triggers, Next and Previous with the Root disabled', async () => {
    const container = mount(() => stepper({ defaultValue: 'shipping', disabled: true }))
    await settle()
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'next').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'step-payment').getAttribute('aria-disabled')).toBe('true')
  })

  it('announces a move made inside the Root in the status region', async () => {
    const container = mount(() => stepper({ defaultValue: 'shipping' }))
    await settle()
    const next = byId(container, 'next')
    next.focus()
    next.click()
    await new Promise((resolve) => setTimeout(resolve, 400))
    await settle()
    const status = byId(container, 'root').nextElementSibling as HTMLElement
    expect(status.textContent).toBe('Step 2 of 3: payment')
  })

  it('renders on the server in both patterns and hydrates without a log', async () => {
    for (const pattern of ['list', 'tabs']) {
      const render = () => h('div', [stepper({ pattern, defaultValue: 'payment' })])
      const html = await renderToString(createSSRApp({ render }))
      expect(html).toContain('role="status"')
      expect(html).toContain(pattern === 'tabs' ? 'role="tablist"' : '<ol')
      expect(html).toContain('data-current')
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const app = createSSRApp({ render })
      app.mount(container)
      cleanups.push(() => (app.unmount(), container.remove()))
      await settle()
      byId(container, 'next').click()
      await settle()
      expect(
        byId(container, 'step-review').getAttribute(
          pattern === 'tabs' ? 'aria-selected' : 'aria-current',
        ),
      ).toBe(pattern === 'tabs' ? 'true' : 'step')
    }
  })
})
