import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import StepperAuditFixture from './fixtures/StepperAuditFixture.svelte'
import StepperOutsideFixture from './fixtures/StepperOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: Record<string, any> | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}, fixture: any = StepperAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props, root: { defaultValue: 'address', ...props.root } })
  apps.push(mount(fixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container,
    get,
    root: () => get('root')!,
    list: () => get('list')!,
    trigger: (step: string) => get(`trigger-${step}`)!,
    panel: (step: string) => get(`panel-${step}`)!,
    item: (step: string) => get(`item-${step}`)!,
    status: () => container.querySelector<HTMLElement>('[role=status]'),
    async update(next: Record<string, any>) {
      Object.assign(
        current,
        next.root ? { ...next, root: { defaultValue: 'address', ...next.root } } : next,
      )
      await settle()
    },
    async click(id: string) {
      get(id)!.click()
      await settle()
    },
    async key(id: string, key: string) {
      get(id)!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
  }
}

const hasAttr = (element: HTMLElement, name: string) => element.hasAttribute(name)

describe('Stepper: structure', () => {
  it('renders the Root, the List, the Items and their parts with the state attributes', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('data-orientation')).toBe('horizontal')
    expect(view.root().getAttribute('data-pattern')).toBe('list')
    expect(hasAttr(view.root(), 'data-linear')).toBe(true)
    expect(hasAttr(view.root(), 'data-disabled')).toBe(false)
    expect(view.list().tagName).toBe('OL')
    expect(view.list().getAttribute('aria-label')).toBe('Checkout')
    expect(view.item('address').tagName).toBe('LI')
    expect(view.trigger('address').tagName).toBe('BUTTON')
    expect(view.trigger('address').getAttribute('type')).toBe('button')
    expect(view.get('indicator-address')!.tagName).toBe('SPAN')
    expect(view.get('indicator-address')!.getAttribute('aria-hidden')).toBe('true')
    expect(view.get('separator-address')!.tagName).toBe('DIV')
    expect(view.get('separator-address')!.getAttribute('aria-hidden')).toBe('true')
    expect(view.panel('address').tagName).toBe('DIV')
  })

  it('numbers the Indicators from 1 and puts the data attributes on every part', async () => {
    const view = await render()
    expect(
      ['address', 'shipping', 'payment'].map((step) => view.get(`indicator-${step}`)!.textContent),
    ).toEqual(['1', '2', '3'])
    for (const element of [
      view.item('address'),
      view.trigger('address'),
      view.get('indicator-address')!,
      view.get('title-address')!,
      view.get('separator-address')!,
    ]) {
      expect(element.getAttribute('data-index')).toBe('0')
      expect(hasAttr(element, 'data-current')).toBe(true)
      expect(element.getAttribute('data-orientation')).toBe('horizontal')
    }
    expect(hasAttr(view.item('shipping'), 'data-current')).toBe(false)
    expect(hasAttr(view.item('payment'), 'data-unreachable')).toBe(true)
    expect(view.get('indicator-address')!.textContent).toBe('1')
  })

  it('renders the Indicator children instead of the number', async () => {
    const view = await render({ indicatorChildren: true })
    expect(view.get('indicator-address')!.textContent).toBe('*')
  })

  it('names the Trigger with the Title and describes it with the Description', async () => {
    const view = await render()
    const title = view.get('title-shipping')!
    expect(title.tagName).toBe('SPAN')
    expect(title.id).not.toBe('')
    expect(view.trigger('shipping').getAttribute('aria-labelledby')).toBe(title.id)
    expect(view.trigger('shipping').getAttribute('aria-describedby')).toBe(
      view.get('description')!.id,
    )
    expect(view.trigger('address').hasAttribute('aria-describedby')).toBe(false)
  })

  it('marks the current step with aria-current on its Trigger once mounted', async () => {
    const view = await render()
    expect(view.trigger('address').getAttribute('aria-current')).toBe('step')
    expect(view.trigger('shipping').hasAttribute('aria-current')).toBe(false)
    expect(view.item('address').hasAttribute('aria-current')).toBe(false)
  })

  it('shows the current Panel and hides the others, labelled by the Title', async () => {
    const view = await render()
    expect(view.panel('address').getAttribute('role')).toBe('group')
    expect(view.panel('address').hidden).toBe(false)
    expect(view.panel('shipping').hidden).toBe(true)
    expect(hasAttr(view.panel('shipping'), 'inert')).toBe(true)
    expect(hasAttr(view.panel('shipping'), 'data-hidden')).toBe(true)
    expect(view.panel('address').getAttribute('aria-labelledby')).toBe(
      view.get('title-address')!.id,
    )
    expect(view.panel('address').textContent!.trim()).toBe('Panel address')
  })

  it('unmounts hidden Panels without keepMounted', async () => {
    const view = await render({ panel: { keepMounted: false } })
    expect(view.panel('address')).not.toBe(null)
    expect(view.panel('shipping')).toBe(null)
  })

  it('writes the position as text in Value and the status region follows the Root', async () => {
    const view = await render()
    expect(view.get('value')!.textContent).toBe('Step 1 of 3')
    expect(view.get('value')!.tagName).toBe('SPAN')
    expect(view.root().nextElementSibling).toBe(view.status())
    expect(view.status()!.getAttribute('aria-live')).toBe('polite')
  })

  it('gives the Value children snippet the values', async () => {
    const view = await render({ valueSnippet: true })
    expect(view.get('values')!.textContent).toBe('1/3:address:address')
  })

  it('adds the state text to the Title: completed, error and optional', async () => {
    const view = await render({
      items: { address: { completed: true }, shipping: { invalid: true, optional: true } },
      root: { defaultValue: 'payment', linear: false },
    })
    expect(view.get('title-address')!.textContent).toBe('address, completed')
    expect(view.get('title-shipping')!.textContent).toBe('shipping, error, optional')
    expect(hasAttr(view.item('address'), 'data-completed')).toBe(true)
    expect(hasAttr(view.item('shipping'), 'data-invalid')).toBe(true)
    expect(hasAttr(view.item('shipping'), 'data-optional')).toBe(true)
    const stateText = view.get('title-address')!.lastElementChild as HTMLElement
    expect(stateText.getAttribute('style')).toContain('clip-path')
  })

  it('takes labels for the Value and the state text', async () => {
    const view = await render({
      root: { labels: { value: 'Schritt {index} von {count}', stateOptional: ', optional' } },
      items: { shipping: { optional: true } },
    })
    expect(view.get('value')!.textContent).toBe('Schritt 1 von 3')
    expect(view.get('title-shipping')!.textContent).toBe('shipping, optional')
  })
})

describe('Stepper: moving', () => {
  it('moves with Next and Previous, reporting the change', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange, linear: false } })
    expect(view.get('previous')!.getAttribute('aria-disabled')).toBe('true')
    await view.click('next')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('shipping')
    expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
    expect(onValueChange.mock.calls[0][1].activationDirection).toBe('forward')
    expect(view.panel('shipping').hidden).toBe(false)
    expect(view.panel('address').hidden).toBe(true)
    expect(view.trigger('shipping').getAttribute('aria-current')).toBe('step')
    expect(view.get('value')!.textContent).toBe('Step 2 of 3')
    expect(view.get('panel-shipping')!.getAttribute('data-activation-direction')).toBe('forward')
    await view.click('previous')
    expect(onValueChange.mock.calls[1][0]).toBe('address')
    expect(onValueChange.mock.calls[1][1].reason).toBe('previous-press')
    expect(view.panel('address').hidden).toBe(false)
  })

  it('announces the step in the status region', async () => {
    const view = await render({ root: { linear: false } })
    view.get('next')!.focus()
    await view.click('next')
    expect(view.status()!.textContent).toBe('Step 2 of 3: shipping')
  })

  it('moves with a Trigger press and disables Next at the last step', async () => {
    const view = await render({ root: { linear: false } })
    await view.click('trigger-payment')
    expect(view.panel('payment').hidden).toBe(false)
    expect(view.get('next')!.getAttribute('aria-disabled')).toBe('true')
    expect(hasAttr(view.get('next')!, 'data-disabled')).toBe(true)
    expect(view.get('previous')!.hasAttribute('aria-disabled')).toBe(false)
  })

  it('refuses a move that onValueChange cancels', async () => {
    const view = await render({
      root: { linear: false, onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('next')
    expect(view.panel('address').hidden).toBe(false)
    expect(view.trigger('address').getAttribute('aria-current')).toBe('step')
  })

  it('refuses a forward move past an invalid step with linear and keeps the later steps unreachable', async () => {
    const view = await render({ items: { address: { invalid: true } } })
    await view.click('next')
    expect(view.panel('address').hidden).toBe(false)
    expect(view.trigger('payment').getAttribute('aria-disabled')).toBe('true')
    expect(view.trigger('payment').tabIndex).toBe(0)
  })

  it('shows a controlled value and follows its change', async () => {
    const view = await render({ root: { value: 'shipping', linear: false } })
    expect(view.panel('shipping').hidden).toBe(false)
    await view.update({ root: { value: 'payment', linear: false } })
    expect(view.panel('payment').hidden).toBe(false)
    expect(view.trigger('payment').getAttribute('aria-current')).toBe('step')
  })

  it('keeps a controlled step when the parent does not write the move back', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 'address', onValueChange, linear: false } })
    await view.click('next')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.panel('address').hidden).toBe(false)
  })

  it('starts from defaultValue', async () => {
    const view = await render({ root: { defaultValue: 'shipping', linear: false } })
    expect(view.panel('shipping').hidden).toBe(false)
    expect(view.get('value')!.textContent).toBe('Step 2 of 3')
  })

  it('falls back to the first step for a value that matches none', async () => {
    const view = await render({ root: { defaultValue: 'nowhere' } })
    expect(view.panel('address').hidden).toBe(false)
    expect(
      errors
        .splice(0)
        .map((entry) => String(entry[0]))
        .join(' '),
    ).toContain('value nowhere matches no <Stepper.Item>')
  })

  it('skips a disabled step with Next', async () => {
    const view = await render({
      root: { linear: false },
      items: { shipping: { disabled: true } },
    })
    expect(hasAttr(view.item('shipping'), 'data-disabled')).toBe(true)
    expect(view.trigger('shipping').getAttribute('aria-disabled')).toBe('true')
    await view.click('next')
    expect(view.panel('payment').hidden).toBe(false)
  })

  it('disables everything with the Root', async () => {
    const view = await render({ root: { disabled: true } })
    expect(hasAttr(view.root(), 'data-disabled')).toBe(true)
    expect(view.get('next')!.getAttribute('aria-disabled')).toBe('true')
    await view.click('next')
    expect(view.panel('address').hidden).toBe(false)
  })

  it('moves and validates through actionsRef', async () => {
    const actionsRef = new ActionsRef()
    const view = await render({ root: { actionsRef, linear: false } })
    expect(Object.keys(actionsRef.current!)).toHaveLength(3)
    expect(Object.keys(actionsRef.current!)).toEqual(
      expect.arrayContaining(['next', 'previous', 'validate']),
    )
    expect(actionsRef.current!.validate()).toBe(true)
    expect(actionsRef.current!.next()).toBe(true)
    await settle()
    expect(view.panel('shipping').hidden).toBe(false)
    expect(actionsRef.current!.previous()).toBe(true)
    await settle()
    expect(view.panel('address').hidden).toBe(false)
  })

  it('renders links with getStepHref in the list pattern', async () => {
    const view = await render({
      root: { getStepHref: (value: string) => `/${value}`, linear: false },
    })
    expect(view.trigger('shipping').tagName).toBe('A')
    expect(view.trigger('shipping').getAttribute('href')).toBe('/shipping')
    expect(view.trigger('address').getAttribute('aria-current')).toBe('step')
    expect(view.trigger('shipping').hasAttribute('aria-current')).toBe(false)
  })

  it('blocks a link to an unreachable step', async () => {
    const view = await render({ root: { getStepHref: (value: string) => `/${value}` } })
    expect(view.trigger('payment').hasAttribute('href')).toBe(false)
    expect(view.trigger('payment').getAttribute('role')).toBe('link')
    expect(view.trigger('payment').getAttribute('aria-disabled')).toBe('true')
  })
})

describe('Stepper: tabs pattern', () => {
  it('renders a tablist with tabs, one tab stop and the panels as tabpanels', async () => {
    const view = await render({ root: { pattern: 'tabs', linear: false }, panelsOutside: true })
    expect(view.list().getAttribute('role')).toBe('tablist')
    expect(view.item('address').getAttribute('role')).toBe('presentation')
    expect(view.trigger('address').getAttribute('role')).toBe('tab')
    expect(view.trigger('address').getAttribute('aria-selected')).toBe('true')
    expect(view.trigger('shipping').getAttribute('aria-selected')).toBe('false')
    expect(view.trigger('address').tabIndex).toBe(0)
    expect(view.trigger('shipping').tabIndex).toBe(-1)
    expect(view.panel('address').getAttribute('role')).toBe('tabpanel')
    expect(view.trigger('address').getAttribute('aria-controls')).toBe(view.panel('address').id)
    expect(view.panel('address').tabIndex).toBe(0)
    expect(view.trigger('address').hasAttribute('aria-current')).toBe(false)
  })

  it('moves the tab stop with the arrow keys and activates with Enter', async () => {
    const view = await render({ root: { pattern: 'tabs', linear: false }, panelsOutside: true })
    view.trigger('address').focus()
    await view.key('trigger-address', 'ArrowRight')
    expect(document.activeElement).toBe(view.trigger('shipping'))
    expect(view.trigger('shipping').tabIndex).toBe(0)
    expect(view.trigger('address').tabIndex).toBe(-1)
    await view.key('trigger-shipping', 'Enter')
    expect(view.panel('shipping').hidden).toBe(false)
    expect(view.trigger('shipping').getAttribute('aria-selected')).toBe('true')
  })

  it('writes aria-orientation on a vertical tablist', async () => {
    const view = await render({
      root: { pattern: 'tabs', orientation: 'vertical', linear: false },
      panelsOutside: true,
    })
    expect(view.list().getAttribute('aria-orientation')).toBe('vertical')
    expect(view.root().getAttribute('data-orientation')).toBe('vertical')
  })
})

describe('Stepper: Svelte idioms', () => {
  it('binds ref on the Root, the List, an Item, a Trigger and a Panel', async () => {
    const refs: Record<string, any> = {}
    const view = await render({ record: (name: string, value: unknown) => (refs[name] = value) })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.list).toBe(view.list())
    expect(refs.refs.item).toBe(view.item('payment'))
    expect(refs.refs.trigger).toBe(view.trigger('payment'))
    expect(refs.refs.panel).toBe(view.panel('payment'))
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        linear: false,
        class: (state: { pattern: string }) => `is-${state.pattern}`,
        style: (state: { orientation: string }) => `--o: ${state.orientation}`,
      },
      items: {
        address: { class: (state: { current: boolean }) => (state.current ? 'now' : 'later') },
      },
      trigger: { style: { color: 'red' } },
    })
    expect(view.root().className).toBe('is-list')
    expect(view.root().style.getPropertyValue('--o')).toBe('horizontal')
    expect(view.item('address').className).toBe('now')
    expect(view.trigger('address').style.color).toBe('red')
    await view.click('next')
    expect(view.item('address').className).toBe('later')
  })

  it('renders a Trigger and a Panel through render snippets with props and state', async () => {
    const view = await render({ renderTrigger: true, renderPanel: true })
    expect(view.trigger('address').getAttribute('data-rendered-current')).toBe('true')
    expect(view.trigger('address').getAttribute('data-rendered-index')).toBe('0')
    expect(view.trigger('address').getAttribute('aria-current')).toBe('step')
    expect(view.panel('address').tagName).toBe('SECTION')
    expect(view.panel('address').getAttribute('data-rendered-hidden')).toBe('false')
    expect(view.panel('address').getAttribute('role')).toBe('group')
    expect(view.panel('address').textContent!.trim()).toBe('Panel address')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { id: 'wizard', 'data-x': '1' },
      trigger: { title: 'go', onclick },
      panel: { 'aria-label': 'Details' },
    })
    expect(view.root().id).toBe('wizard')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.trigger('address').title).toBe('go')
    expect(view.panel('address').getAttribute('aria-label')).toBe('Details')
    view.trigger('address').click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('keeps an author id on the Title and the Panel', async () => {
    const view = await render({ panel: { id: 'mine' } })
    expect(view.panel('address').id).toBe('mine')
  })

  it('runs an attachment on a Trigger', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attachTrigger: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.trigger('address')])
  })

  it('warns once for a Trigger outside an Item', async () => {
    await render({ outsideTrigger: true })
    const warned = errors
      .splice(0)
      .map((entry) => String(entry[0]))
      .join(' ')
    expect(warned).toContain('Stepper.Trigger')
  })

  it('throws a named error for a part outside a Root', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() => mount(StepperOutsideFixture, { target: container })).toThrow(
      /StepperRootContext is missing/,
    )
    errors.splice(0)
  })

  it('throws a named error for an Indicator outside an Item', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(StepperOutsideFixture, { target: container, props: { part: 'item' } }),
    ).toThrow(/StepperItemContext is missing/)
    errors.splice(0)
  })
})
