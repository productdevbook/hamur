import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { listDetailPrimitive as ListDetailPrimitive } from '../src/list-detail'
import type * as Primitive from '../src/primitive'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>

export interface ListDetailFixtureOptions {
  options?: Options
  items?: string[]
  /** Items rendered as links, with `nativeButton: false`. */
  links?: boolean
  itemProps?: Record<string, Options>
  title?: boolean
  detailTag?: string
  /** Patches after the step that changed the state, as an async renderer does. */
  deferred?: boolean
  container?: Element
}

/**
 * A ListDetail over the DOM. As a renderer does, it patches a part, then tells its binding of the
 * commit, and binds the parts children first.
 */
export function renderListDetail(
  k: Kernel,
  primitive: typeof ListDetailPrimitive,
  bindPart: typeof Primitive.bindPart,
  {
    options = {},
    items = ['a', 'b', 'c'],
    links = false,
    itemProps = {},
    title: hasTitle = true,
    detailTag = 'div',
    deferred = false,
    container = document.body,
  }: ListDetailFixtureOptions = {},
) {
  const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
  let current = options
  let ids = 0

  const make = (slot: string, tag: string, props: Options = {}) => {
    const element = document.createElement(tag)
    const handle = instance.part(slot as never, props)
    const id = `${slot}-${(ids += 1)}`
    element.id = id
    const unregister = handle.register(id)
    let unbind: ReturnType<typeof bindPart> | undefined
    const stop = handle.watch(
      () => props,
      (result) => {
        const commit = () => {
          for (const [name, value] of Object.entries(result.attrs)) {
            if (value === undefined) element.removeAttribute(name)
            else element.setAttribute(name, value)
          }
          if (slot === 'empty') element.style.display = result.present ? '' : 'none'
          unbind?.update({ ...props })
        }
        if (deferred) queueMicrotask(commit)
        else commit()
      },
    )
    return {
      element,
      bind() {
        unbind = bindPart(instance, slot, element, props)
      },
      unmount() {
        stop()
        unregister()
        unbind?.()
        element.remove()
      },
    }
  }

  const root = make('root', 'div')
  const list = make('list', 'div')
  const detail = make('detail', detailTag)
  const back = make('back', 'button')
  const empty = make('empty', 'div')
  const input = document.createElement('input')
  const note = document.createElement('p')
  note.textContent = 'Note'
  const parts = [list, detail, back, empty]

  const makeItem = (value: string) => {
    const part = make('item', links ? 'a' : 'button', {
      value,
      ...(links && { nativeButton: false }),
      ...itemProps[value],
    })
    if (links) part.element.setAttribute('href', `#${value}`)
    part.element.textContent = value
    parts.push(part)
    return part
  }
  const rows = new Map(items.map((value) => [value, makeItem(value)]))
  const makeTitle = () => {
    const part = make('title', 'h2')
    part.element.textContent = 'Title'
    parts.push(part)
    return part
  }
  const title = hasTitle ? makeTitle() : undefined

  root.element.append(list.element, detail.element)
  for (const row of rows.values()) list.element.append(row.element)
  detail.element.append(back.element, ...(title ? [title.element] : []), note, input, empty.element)
  container.append(root.element)
  for (const part of parts) part.bind()
  root.bind()
  instance.keep()

  return {
    instance,
    root: root.element,
    list: list.element,
    detail: detail.element,
    back: back.element,
    empty: empty.element,
    title: title?.element,
    input,
    note,
    item: (value: string) => rows.get(value)!.element,
    removeItem: (value: string) => rows.get(value)!.unmount(),
    removeTitle: () => title!.unmount(),
    addTitle() {
      const part = makeTitle()
      detail.element.append(part.element)
      part.bind()
      return part.element
    },
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current)
    },
    unmount() {
      for (const part of parts) part.unmount()
      root.unmount()
      instance.destroy()
    },
  }
}

export type RenderedListDetail = ReturnType<typeof renderListDetail>
