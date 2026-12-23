import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type * as Repeater from '../src/repeater'
import type * as Primitive from '../src/primitive'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>

export async function loadRepeater(k: Kernel) {
  const [repeater, primitive, core, warnings] = await Promise.all([
    import('../src/repeater'),
    import('../src/primitive'),
    import('@hamur/ui-core'),
    import('@hamur/ui-utils/warn'),
  ])
  return { k, repeater, bindPart: primitive.bindPart, core, warnings }
}

interface Loaded {
  k: Kernel
  repeater: typeof Repeater
  bindPart: typeof Primitive.bindPart
  core: typeof import('@hamur/ui-core')
}

export interface RenderedRow {
  item: HTMLElement
  handle: HTMLButtonElement
  text: HTMLInputElement
  yes: HTMLInputElement
  no: HTMLInputElement
  previous: HTMLButtonElement
  next: HTMLButtonElement
  remove: HTMLButtonElement
}

/**
 * A Repeater over the DOM: as a renderer does, it keeps one element for each key, renames the
 * fields of the rows one after the other, moves the elements and calls `afterRender`.
 */
export function renderRepeater(
  { k, repeater, bindPart, core }: Loaded,
  {
    options = {} as Options,
    fields = true,
    undo = true,
    errors = undefined as Record<string, string> | undefined,
    removeProps = {} as Options,
  } = {},
) {
  const instance = k.kernel.createInstance(repeater.repeaterPrimitive, {
    host: k.testHost.host(),
    options: options as never,
  })
  const api = instance.api as unknown as Repeater.RepeaterApi
  let current = options
  const stops: (() => void)[] = []

  const form = document.createElement('form')
  form.addEventListener('submit', (event) => event.preventDefault())
  document.body.append(form)
  const formInstance = k.kernel.createInstance(core.formPrimitive, {
    host: k.testHost.host(),
    options: { errors },
  })
  stops.push(bindPart(formInstance as never, 'root', form))

  const part = <E extends HTMLElement>(
    slot: string,
    tag: string,
    parent: Element,
    props: Options = {},
    before: Element | null = null,
  ) => {
    const element = document.createElement(tag) as E
    element.id = `${slot}-${String(props.key ?? '')}`
    const handle = instance.part(slot as never, props)
    let unbind: ReturnType<typeof bindPart> | undefined
    const unregister = handle.register(element.id)
    const stop = handle.watch(
      () => props,
      (result) => {
        for (const [name, value] of Object.entries(result.attrs)) {
          if (value === undefined) element.removeAttribute(name)
          else element.setAttribute(name, value)
        }
        const text = (result.state as { text?: string }).text
        if (text !== undefined) element.textContent = text
        if (result.present && !unbind) {
          parent.insertBefore(element, before?.isConnected ? before : null)
          unbind = bindPart(instance as never, slot, element, props)
        } else if (!result.present && unbind) {
          unbind()
          unbind = undefined
          element.remove()
        }
        unbind?.update({ ...props })
      },
    )
    const unmount = () => {
      stop()
      unregister()
      unbind?.()
      unbind = undefined
      element.remove()
    }
    return { element, unmount }
  }

  const root = document.createElement('div')
  form.append(root)
  const list = part('list', 'ul', root)
  const rows = new Map<unknown, RenderedRow & { unmount(): void }>()

  const createRow = (row: { key: string | number; item: unknown }) => {
    const { key } = row
    const item = part('item', 'li', list.element, { key: `i${key}`, value: row.item })
    const inItem = { item: row.item, inItem: true }
    const button = (slot: string, props: Options = {}, id = slot) =>
      part<HTMLButtonElement>(slot, 'button', item.element, {
        key: `${id}${key}`,
        ...inItem,
        ...props,
      })
    const input = (type: string, value: string) => {
      const element = document.createElement('input')
      element.type = type
      element.value = value
      if (type === 'text') element.required = true
      if (fields) item.element.append(element)
      return element
    }
    const handle = button('handle')
    const text = input('text', `text ${key}`)
    const yes = input('radio', 'yes')
    const no = input('radio', 'no')
    const previous = button('moveButton', { to: 'previous' }, 'previous')
    const next = button('moveButton', { to: 'next' }, 'next')
    const remove = button('remove', removeProps)
    const parts = [remove, next, previous, handle, item]
    return {
      item: item.element,
      handle: handle.element,
      text,
      yes,
      no,
      previous: previous.element,
      next: next.element,
      remove: remove.element,
      unmount() {
        for (const each of parts) each.unmount()
      },
    }
  }
  const setName = (element: HTMLInputElement, name: string | undefined) => {
    if (name === undefined) element.removeAttribute('name')
    else if (element.name !== name) element.name = name
  }
  const render = (tracker?: unknown) => {
    const view = instance.view(tracker as never)
    const next = repeater.selectRepeaterRows(view.state as never, view.options as never)
    const keys = new Set(next.map((row) => row.key))
    for (const [key, row] of rows) {
      if (keys.has(key as string)) continue
      rows.delete(key)
      row.unmount()
    }
    next.forEach((row, index) => {
      let shown = rows.get(row.key)
      if (!shown) rows.set(row.key, (shown = createRow(row)))
      setName(shown.text, row.name('text'))
      setName(shown.yes, row.name('choice'))
      setName(shown.no, row.name('choice'))
      const at = list.element.children[index] ?? null
      if (at !== shown.item) list.element.insertBefore(shown.item, at)
    })
    api.afterRender()
  }
  const texts = ['instructions', 'atMin', 'atMax'].map((slot) => part(slot, 'span', root))
  const add = part<HTMLButtonElement>('add', 'button', root)
  const undoButton = undo ? part<HTMLButtonElement>('undo', 'button', root) : null
  const status = part('status', 'div', root)

  stops.push(instance.watch(render))
  const rootPart = instance.part('root')
  stops.push(
    rootPart.watch(
      () => ({}),
      ({ attrs }) => {
        for (const [name, value] of Object.entries(attrs)) {
          if (value === undefined) root.removeAttribute(name)
          else root.setAttribute(name, value)
        }
      },
    ),
  )
  stops.push(bindPart(instance as never, 'root', root))
  api.afterRender()

  return {
    instance,
    api,
    form,
    root,
    list: list.element,
    add: add.element,
    undo: undoButton?.element ?? null,
    status: status.element,
    row(key: string | number) {
      return rows.get(key)!
    },
    keys: () => (instance.state as { value: readonly unknown[] }).value,
    /** The names of the fields as they are in the page, in order, and what a form sends. */
    entries: () => Array.from(new FormData(form).entries()).map(([name, value]) => [name, value]),
    errors: () => {
      const formApi = formInstance.api as import('@hamur/ui-core').FormApi
      return formApi.context(formInstance.state, formInstance.options).errors
    },
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current as never)
    },
    unmount() {
      for (const stop of stops.toReversed()) stop()
      for (const row of rows.values()) row.unmount()
      for (const each of [list, ...texts, add, undoButton, status]) each?.unmount()
      instance.destroy()
      formInstance.destroy()
      form.remove()
    },
  }
}

export type RenderedRepeater = ReturnType<typeof renderRepeater>
