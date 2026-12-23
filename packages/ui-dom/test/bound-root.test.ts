// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderPart } from './render-part'

async function load() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const field = await import('../src/search-field')
  const { bindRoot, getBoundOptions } = await import('../src/bound-root')
  const { createFieldBoundary } = await import('../src/field-boundary')
  const { fieldStateOf } = await import('../src/primitive/fieldControl')
  const { bindPart } = await import('../src/primitive')
  const { defineOptions, definePrimitive, opt } = kernel
  const owner = definePrimitive({
    name: 'finder',
    options: defineOptions({ query: opt.string({ controlled: true, default: '' }) }),
    state: () => ({ steps: 0 }),
    api: (context) => ({
      change(value: string, details: { reason: string }) {
        context.change('query', value, { reason: details.reason, shared: details as never })
      },
      step(_: string, details: { event: Event }) {
        const { shiftKey } = details.event as KeyboardEvent
        context.set('steps', context.state.steps + (shiftKey ? -1 : 1))
      },
    }),
    slots: (slot) => ({ root: slot({}) }),
  })
  const bound = (view: any, api: any) => ({
    value: view.state.query,
    onValueChange: api.change,
    onSearch: api.step,
  })
  return {
    ...k,
    ...field,
    owner,
    bound,
    bindRoot,
    getBoundOptions,
    createFieldBoundary,
    fieldStateOf,
    bindPart,
  }
}

describe.skipIf(typeof document === 'undefined')("a part that is another component's Root", () => {
  let s: Awaited<ReturnType<typeof load>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await load()
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
  })

  const render = (options: Record<string, unknown> = {}, props: Record<string, unknown> = {}) => {
    const host = s.testHost.host()
    const owner = s.kernel.createInstance(s.owner, { host, options })
    const root = s.kernel.createInstance(s.searchFieldPrimitive, {
      host,
      options: { ...props, ...s.getBoundOptions(owner as never, s.bound) } as never,
    })
    const stop = s.bindRoot(owner as never, root as never, s.bound, () => props)
    const control = s.kernel.createInstance(s.searchFieldInputPrimitive, {
      host,
      options: { root } as never,
    })
    const { field, form } = s.createFieldBoundary()
    const api = control.api as unknown as { setField(...args: unknown[]): void }
    api.setField(s.fieldStateOf(field, 'find', 'find'), field, form)
    const element = document.createElement('div')
    const input = document.createElement('input')
    element.append(input)
    document.body.append(element)
    cleanups.push(
      stop,
      renderPart(s.bindPart, root as never, 'root', element),
      renderPart(s.bindPart, control as never, 'root', input),
    )
    return { owner, root, element, input }
  }
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const press = (input: HTMLInputElement, key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    input.dispatchEvent(event)
    return event
  }

  it("shows the owner's value and gives it what is typed", () => {
    const onQueryChange = vi.fn()
    const { owner, root, input } = render({ defaultQuery: 'cat', onQueryChange })
    expect(input.value).toBe('cat')
    type(input, 'cats')
    expect(owner.state.query).toBe('cats')
    expect(root.state.value).toBe('cats')
    expect(onQueryChange.mock.calls[0][0]).toBe('cats')
    expect(onQueryChange.mock.calls[0][1].reason).toBe('none')
  })

  it('clears on Escape, and keeps the value when the owner cancels it', () => {
    let isCanceled = true
    const onQueryChange = vi.fn((_: string, details: { cancel(): void }) => {
      if (isCanceled) details.cancel()
    })
    const { owner, input } = render({ defaultQuery: 'cat', onQueryChange })
    press(input, 'Escape')
    expect(onQueryChange).toHaveBeenCalledTimes(1)
    expect(owner.state.query).toBe('cat')
    expect(input.value).toBe('cat')
    isCanceled = false
    press(input, 'Escape')
    expect(owner.state.query).toBe('')
    expect(input.value).toBe('')
  })

  it('gives Enter and Shift+Enter to the owner', () => {
    const { owner, input } = render({ defaultQuery: 'cat' })
    expect(press(input, 'Enter').defaultPrevented).toBe(true)
    press(input, 'Enter')
    expect(owner.state.steps).toBe(2)
    press(input, 'Enter', { shiftKey: true })
    expect(owner.state.steps).toBe(1)
  })

  it("keeps the part's own props, and the bound ones over them", () => {
    const { root, input } = render({ defaultQuery: 'cat' }, { readOnly: true, value: 'dog' })
    expect(root.state.value).toBe('cat')
    expect(input.readOnly).toBe(true)
  })

  it('follows the owner after an update from outside', () => {
    const { owner, input } = render({ query: 'cat' })
    type(input, 'cats')
    expect(owner.state.query).toBe('cat')
    owner.update({ query: 'dog' })
    expect(input.value).toBe('dog')
  })
})
