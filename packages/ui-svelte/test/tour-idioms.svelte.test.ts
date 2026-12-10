import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { Tour } from '../src/tour'
import TourAuditFixture from './fixtures/TourAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
class Ref<T = any> {
  current: T | null = null
}
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  await tick()
}

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

const box = {
  x: 100,
  y: 100,
  width: 120,
  height: 40,
  top: 100,
  left: 100,
  right: 220,
  bottom: 140,
  toJSON() {
    return this
  },
}
function size(...ids: string[]) {
  for (const id of ids) {
    const element = byId(id)!
    Object.defineProperty(element, 'getBoundingClientRect', {
      configurable: true,
      value: () => box,
    })
    Object.defineProperty(element, 'getClientRects', { configurable: true, value: () => [box] })
  }
}

async function render(props: Record<string, any> = {}, { sized = false } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = { child: [] }
  const current = $state({
    record: (name: string, value: unknown) =>
      name === 'child' ? seen.child.push(value) : (seen[name] = value),
    ...props,
  })
  apps.push(mount(TourAuditFixture, { target: container, props: current }))
  flushSync()
  if (sized) size('target-one', 'target-two', 'target-three')
  await settle()
  return {
    container,
    seen,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      byId(id)!.click()
      await settle()
    },
    async open() {
      byId('trigger')!.click()
      await until(() => byId('popup') != null)
      await settle()
    },
  }
}

const progress = () => byId('progress')?.textContent

describe('Tour: opening and steps', () => {
  it('opens from the Trigger with trigger-press and renders the parts', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } }, { sized: true })
    expect(byId('popup')).toBe(null)
    await view.open()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    const [open, details] = onOpenChange.mock.calls[0]
    expect(open).toBe(true)
    expect(details.reason).toBe('trigger-press')
    expect(details.trigger).toBe(byId('trigger'))
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('trigger')!.getAttribute('aria-haspopup')).toBe('dialog')
    const popup = byId('popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-first')).toBe(true)
    expect(popup.hasAttribute('data-last')).toBe(false)
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(byId('title')!.tagName).toBe('H2')
    expect(byId('description')!.tagName).toBe('P')
    expect(byId('backdrop')).not.toBe(null)
    expect(byId('spotlight')).not.toBe(null)
    expect(byId('arrow')).not.toBe(null)
    expect(progress()).toBe('1 of 3')
    expect(byId('title')!.textContent).toBe('Welcome')
  })

  it('writes the default texts of the buttons and Done on the last step', async () => {
    const view = await render(
      { root: { defaultOpen: true, defaultStep: 'three' } },
      { sized: true },
    )
    await settle()
    expect(byId('previous')!.textContent).toBe('Previous')
    expect(byId('next')!.textContent).toBe('Done')
    expect(byId('next')!.hasAttribute('data-last')).toBe(true)
    expect(byId('skip')!.textContent).toBe('Skip tour')
    expect(byId('close')!.textContent).toBe('Close tour')
    expect(byId('popup')!.hasAttribute('data-last')).toBe(true)
    await view.update({
      root: { defaultOpen: true, defaultStep: 'three', labels: { skip: 'Leave' } },
    })
    expect(byId('skip')!.textContent).toBe('Leave')
  })

  it('passes the shown step to the children snippet, then null once closed', async () => {
    const view = await render({ root: { defaultOpen: true } }, { sized: true })
    await settle()
    const shown = view.seen.child.at(-1)
    expect(shown.step.id).toBe('one')
    expect(shown.index).toBe(0)
    expect(shown.count).toBe(3)
    expect(shown.first).toBe(true)
    expect(shown.last).toBe(false)
    expect(shown.open).toBe(true)
    await view.click('close')
    await until(() => byId('popup') == null)
    await settle()
    const closed = view.seen.child.at(-1)
    expect(closed.open).toBe(false)
    expect(closed.step).toBe(null)
    expect(closed.index).toBe(-1)
    expect(
      view.seen.child.some((args: any) => args.open === false && args.step?.id === 'one'),
    ).toBe(true)
  })

  it('moves with Next and Previous and reports onStepChange', async () => {
    const onStepChange = vi.fn()
    const view = await render({ root: { onStepChange } }, { sized: true })
    await view.open()
    await view.click('next')
    expect(progress()).toBe('2 of 3')
    expect(byId('title')!.textContent).toBe('Search')
    expect(onStepChange).toHaveBeenCalledTimes(1)
    const [id, details] = onStepChange.mock.calls[0]
    expect(id).toBe('two')
    expect(details.reason).toBe('next-press')
    expect(details.index).toBe(1)
    expect(details.count).toBe(3)
    expect(byId('popup')!.getAttribute('data-direction')).toBe('next')
    await view.click('previous')
    expect(progress()).toBe('1 of 3')
    expect(onStepChange.mock.calls[1][1].reason).toBe('previous-press')
    expect(byId('popup')!.getAttribute('data-direction')).toBe('previous')
  })

  it('keeps Previous focusable and disabled on the first step', async () => {
    const view = await render({ root: { defaultOpen: true } }, { sized: true })
    await settle()
    const previous = byId('previous')!
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect((previous as HTMLButtonElement).disabled).toBe(false)
    await view.click('previous')
    expect(progress()).toBe('1 of 3')
    await view.click('next')
    expect(byId('previous')!.hasAttribute('data-disabled')).toBe(false)
    expect(byId('previous')!.hasAttribute('aria-disabled')).toBe(false)
  })

  it('does not move a step the app cancels', async () => {
    const onStepChange = vi.fn((_: string, details: any) => details.cancel())
    const view = await render({ root: { defaultOpen: true, onStepChange } }, { sized: true })
    await settle()
    await view.click('next')
    expect(onStepChange).toHaveBeenCalledTimes(1)
    expect(progress()).toBe('1 of 3')
  })

  it('finishes on the last step with complete, and closes with Skip and Close', async () => {
    const onOpenChange = vi.fn()
    const view = await render(
      { root: { defaultOpen: true, defaultStep: 'three', onOpenChange } },
      { sized: true },
    )
    await settle()
    await view.click('next')
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('complete')
    await view.open()
    await view.click('skip')
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('skip-press')
    await view.open()
    await view.click('close')
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('close-press')
  })

  it('closes on Escape', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { defaultOpen: true, onOpenChange } }, { sized: true })
    await settle()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
  })

  it('moves with the arrow keys', async () => {
    const onStepChange = vi.fn()
    await render({ root: { defaultOpen: true, onStepChange } }, { sized: true })
    await settle()
    byId('popup')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(progress()).toBe('2 of 3')
    expect(onStepChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('follows a controlled open and step', async () => {
    const onOpenChange = vi.fn()
    const onStepChange = vi.fn()
    const view = await render(
      { root: { open: false, step: 'two', onOpenChange, onStepChange } },
      { sized: true },
    )
    byId('trigger')!.click()
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)
    await view.update({ root: { open: true, step: 'two', onOpenChange, onStepChange } })
    await until(() => byId('popup') != null)
    expect(progress()).toBe('2 of 3')
    await view.click('next')
    expect(onStepChange.mock.calls[0][0]).toBe('three')
    expect(progress()).toBe('2 of 3')
    await view.update({ root: { open: true, step: 'three', onOpenChange, onStepChange } })
    expect(progress()).toBe('3 of 3')
  })

  it('starts at defaultStep, and at the step of the Trigger', async () => {
    const view = await render({ root: { defaultStep: 'two' } }, { sized: true })
    await view.open()
    expect(progress()).toBe('2 of 3')
    await view.click('close')
    await until(() => byId('popup') == null)
    await view.update({ trigger: { step: 'three' } })
    await view.open()
    expect(progress()).toBe('3 of 3')
  })

  it('gives actionsRef start, next, previous, goTo and close while the Root is mounted', async () => {
    const actionsRef = new Ref()
    await render({ root: { actionsRef } }, { sized: true })
    expect(actionsRef.current).not.toBe(null)
    actionsRef.current.start('two')
    await until(() => byId('popup') != null)
    await settle()
    expect(progress()).toBe('2 of 3')
    actionsRef.current.next()
    await settle()
    expect(progress()).toBe('3 of 3')
    actionsRef.current.previous()
    await settle()
    expect(progress()).toBe('2 of 3')
    actionsRef.current.goTo('one')
    await settle()
    expect(progress()).toBe('1 of 3')
    actionsRef.current.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })
})

describe('Tour: handle and detached triggers', () => {
  it('opens from a detached Trigger at its step, and through the handle', async () => {
    const handle = Tour.createHandle()
    await render({ handle, withTrigger: false, detached: { handle, step: 'two' } }, { sized: true })
    expect(handle.isOpen).toBe(false)
    byId('detached')!.click()
    await until(() => byId('popup') != null)
    await settle()
    expect(handle.isOpen).toBe(true)
    expect(progress()).toBe('2 of 3')
    expect(byId('detached')!.hasAttribute('data-popup-open')).toBe(true)
    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)
    handle.open()
    await until(() => byId('popup') != null)
    expect(handle.isOpen).toBe(true)
  })
})

describe('Tour: parts and refs', () => {
  it('renders the portal under the body and keeps it mounted with keepMounted', async () => {
    const view = await render({ portal: { keepMounted: true } }, { sized: true })
    expect(byId('portal')).not.toBe(null)
    expect(byId('portal')!.parentElement).toBe(document.body)
    await view.open()
    expect(byId('popup')).not.toBe(null)
  })

  it('renders into a given container', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    await render({ root: { defaultOpen: true }, portal: { container } }, { sized: true })
    await settle()
    expect(byId('portal')!.parentElement).toBe(container)
  })

  it('renders the Spotlight only while the step has a hole, and the Backdrop unless the step turns it off', async () => {
    const steps = [
      { id: 'one', target: '#target-one', backdrop: false },
      { id: 'two', target: '#target-two' },
    ]
    const view = await render({ root: { defaultOpen: true }, steps }, { sized: true })
    await settle()
    expect(byId('backdrop')).toBe(null)
    await view.click('next')
    expect(byId('backdrop')).not.toBe(null)
  })

  it('binds a ref on every part', async () => {
    const view = await render({ root: { defaultOpen: true } }, { sized: true })
    await settle()
    for (const name of [
      'trigger',
      'portal',
      'backdrop',
      'spotlight',
      'positioner',
      'popup',
      'arrow',
      'title',
      'description',
      'progress',
      'previous',
      'next',
      'skip',
      'close',
    ]) {
      expect(view.seen.refs[name], name).toBe(byId(name))
    }
  })
})

describe('Tour: render, class and style', () => {
  it('renders the Trigger and Next through render snippets with their state', async () => {
    const view = await render(
      { root: { defaultOpen: true }, renderPart: 'trigger' },
      { sized: true },
    )
    await settle()
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('I')
    expect(JSON.parse(trigger.getAttribute('data-rendered')!)).toEqual({
      open: true,
      disabled: false,
    })
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    await view.update({ renderPart: 'next' })
    const next = byId('next')!
    expect(next.tagName).toBe('I')
    expect(JSON.parse(next.getAttribute('data-rendered')!)).toEqual({ last: false })
  })

  it('renders Progress through a render snippet with its state', async () => {
    await render({ root: { defaultOpen: true }, renderPart: 'progress' }, { sized: true })
    await settle()
    expect(JSON.parse(byId('progress')!.getAttribute('data-rendered')!)).toEqual({
      index: 0,
      count: 3,
      first: true,
      last: false,
    })
    expect(byId('progress')!.textContent).toBe('1 of 3')
  })

  it.each([
    { name: 'a string', class: 'one two' },
    { name: 'an array', class: ['one', { two: true, three: false }] },
    { name: 'a function', class: () => 'one two' },
  ])('accepts $name as the popup class', async ({ class: value }) => {
    await render({ root: { defaultOpen: true }, popup: { class: value } }, { sized: true })
    await settle()
    expect(byId('popup')!.classList.contains('one')).toBe(true)
    expect(byId('popup')!.classList.contains('two')).toBe(true)
  })

  it.each([
    { name: 'a string', style: 'color: red' },
    { name: 'an object', style: { color: 'red' } },
    { name: 'a function', style: () => ({ color: 'red' }) },
  ])('accepts $name as the popup style', async ({ style }) => {
    await render({ root: { defaultOpen: true }, popup: { style } }, { sized: true })
    await settle()
    expect(byId('popup')!.style.color).toBe('red')
  })

  it('passes the state to class functions', async () => {
    await render(
      {
        root: { defaultOpen: true },
        trigger: { class: (state: any) => (state.open ? 'is-open' : 'is-closed') },
        popup: { class: (state: any) => (state.first ? 'is-first' : 'is-later') },
        next: { class: (state: any) => (state.last ? 'is-last' : 'is-more') },
      },
      { sized: true },
    )
    await settle()
    expect(byId('trigger')!.classList.contains('is-open')).toBe(true)
    expect(byId('popup')!.classList.contains('is-first')).toBe(true)
    expect(byId('next')!.classList.contains('is-more')).toBe(true)
  })

  it('keeps an author attribute on Next', async () => {
    await render(
      { root: { defaultOpen: true }, next: { 'aria-label': 'Go on', 'data-x': '1' } },
      { sized: true },
    )
    await settle()
    expect(byId('next')!.getAttribute('aria-label')).toBe('Go on')
    expect(byId('next')!.getAttribute('data-x')).toBe('1')
  })
})

describe('Tour: handlers', () => {
  it('runs the author handler of Next and Trigger beside the part own, the author first', async () => {
    const order: string[] = []
    const view = await render(
      {
        root: { onStepChange: () => order.push('step'), onOpenChange: () => order.push('open') },
        trigger: { onclick: () => order.push('trigger') },
        next: { onclick: () => order.push('next') },
      },
      { sized: true },
    )
    await view.open()
    await view.click('next')
    expect(order).toEqual(['trigger', 'open', 'next', 'step'])
  })

  it('does not open a disabled Trigger', async () => {
    const onOpenChange = vi.fn()
    const view = await render(
      { root: { onOpenChange }, trigger: { disabled: true } },
      { sized: true },
    )
    await view.click('trigger')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(byId('trigger')!.hasAttribute('data-disabled')).toBe(true)
  })
})

describe('Tour: errors and warnings', () => {
  it('throws for a part outside a Root', () => {
    for (const part of ['Popup', 'Next', 'Close', 'Title']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() => {
        mount((Tour as any)[part], { target: container, props: {} })
        flushSync()
      }, part).toThrow(/TourRootContext is missing/)
      errors.length = 0
    }
  })

  it('throws for a Trigger with neither a Root nor a handle', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() => {
      mount(Tour.Trigger, { target: container, props: {} })
      flushSync()
    }).toThrow(
      /Tour\.Trigger> must be either used within a <Tour\.Root> component or provided with a handle/,
    )
    errors.length = 0
  })

  it('warns once about duplicate step ids', async () => {
    const steps = [
      { id: 'a', target: '#target-one' },
      { id: 'a', target: '#target-two' },
    ]
    await render({ steps })
    await settle()
    const warned = errors.filter((args) => String(args[0]).includes('duplicate step ids'))
    expect(warned).toHaveLength(1)
    errors.length = 0
  })
})
