import type { DataTableSection } from '@hamur/ui-core'
import type { SlotRecord } from '@hamur/ui-core/primitive/index'

type Props = Record<string, unknown>
type Binding = (() => void) & { update(props: Props): void }

/** The table's own parts: the author's native elements, each marked with its part's `data-slot`. */
export const nativeTableSlots = [
  'caption',
  'header',
  'body',
  'footer',
  'row',
  'columnHeader',
  'rowHeader',
  'cell',
  'empty',
] as const
type NativeSlot = (typeof nativeTableSlots)[number]

const closestOf = (host: Element, selector: string) =>
  host.parentElement?.closest<HTMLElement>(selector) ?? undefined

export const numberOf = (element: Element, name: string) => {
  const value = element.getAttribute(name)
  return value === null || value === '' ? undefined : Number(value)
}

const textOf = (element: Element, name: string) => element.getAttribute(name) ?? undefined

/** The same object while its entries are the same: a part's props change only when they do. */
export function keeper() {
  const cache = new WeakMap<Element, object>()
  return function kept<T extends object>(element: Element, next: T): T {
    const before = cache.get(element) as T | undefined
    if (
      before &&
      Object.keys(next).length === Object.keys(before).length &&
      Object.keys(next).every((key) => Object.is(before[key as never], next[key as never]))
    )
      return before
    cache.set(element, next)
    return next
  }
}

/**
 * Makes the property options `names` of a native element accessors that call `changed` when set,
 * keeping a value set before; returns the restore, which leaves the values as plain properties.
 */
function watchProperties(element: HTMLElement, names: string[], changed: () => void) {
  const own = element as HTMLElement & Props
  const values = new Map<string, unknown>()
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(own, name)) {
      values.set(name, own[name])
      delete own[name]
    }
    Object.defineProperty(own, name, {
      configurable: true,
      enumerable: true,
      get: () => values.get(name),
      set(value: unknown) {
        if (Object.is(values.get(name), value)) return
        values.set(name, value)
        changed()
      },
    })
  }
  return () => {
    for (const name of names) {
      delete own[name]
      if (values.has(name)) own[name] = values.get(name)
    }
  }
}

const unbind = (entry: { binding: Binding; restore: () => void }) => {
  entry.binding()
  entry.restore()
}

/** The native table slots share a DOM lifecycle. Each owner supplies its own row model. */
export function nativeTable<Row extends object>(
  slots: Record<NativeSlot, SlotRecord>,
  tags: Record<NativeSlot, string>,
  root: string,
  keyOf: (element: Element) => string,
  rowOf: (row: HTMLElement) => Row,
  rowAttributes: string[],
  bodyProperty?: string,
) {
  const markOf = (slot: NativeSlot) => slots[slot].attrs['data-slot'] as string
  const marked = (...names: NativeSlot[]) =>
    names.map((slot) => `[data-slot="${markOf(slot)}"]`).join(',')
  const slotOf = new Map<string, { slot: NativeSlot; names: string[] }>()
  const all = marked(...nativeTableSlots)
  const sections = marked('header', 'body', 'footer')
  const sectionOf = (row: Element) => {
    const section = closestOf(row, sections)
    return section && (slotOf.get(section.getAttribute('data-slot')!)!.slot as DataTableSection)
  }
  const rows = marked('row', 'empty')
  const column = marked('columnHeader')
  const selectAll = `${root}-select-all-checkbox`
  const rowElement = (host: HTMLElement) => closestOf(host, rows)

  // Build descriptors before defining the elements, which can upgrade server markup immediately.
  const native = {} as Record<NativeSlot, { tag: string; dataSlot: string; options: string[] }>
  for (const slot of nativeTableSlots) {
    const props = slots[slot].props
    const options = Object.keys(props).filter((key) => key !== 'key' && !props[key].internal)
    const names = options.filter((key) => !/^(?:string|number|boolean|enum)$/.test(props[key].kind))
    if (slot === 'body' && bodyProperty) {
      options.push(bodyProperty)
      names.push(bodyProperty)
    }
    const dataSlot = markOf(slot)
    slotOf.set(dataSlot, { slot, names })
    native[slot] = { tag: tags[slot], dataSlot, options }
  }

  const keptHeader = keeper()
  const keptCheckbox = keeper()
  const keptProps = keeper()

  const headerOf = (header: HTMLElement) =>
    keptHeader(header, { key: keyOf(header), column: textOf(header, 'column') })

  function checkboxOf(checkbox: HTMLElement) {
    const disabled = checkbox.hasAttribute('disabled')
    if (checkbox.localName === selectAll)
      return keptCheckbox(checkbox, { kind: 'all' as const, disabled })
    const row = rowElement(checkbox)
    return keptCheckbox(checkbox, {
      kind: 'row' as const,
      row: row ? rowOf(row) : undefined,
      disabled,
    })
  }

  /** The props of a native part, read from its attributes and the parts around it. */
  function propsOf(slot: NativeSlot, element: HTMLElement): Props {
    const key = keyOf(element)
    switch (slot) {
      case 'row':
        return keptProps(element, {
          ...rowOf(element),
          label: textOf(element, 'label'),
          onAction: (element as HTMLElement & Props).onAction,
        })
      case 'columnHeader':
      case 'rowHeader':
      case 'cell': {
        const row = rowElement(element)
        return keptProps(element, {
          key,
          row: row ? rowOf(row) : undefined,
          columnIndex: numberOf(element, 'column-index'),
          ...(slot === 'columnHeader'
            ? { column: textOf(element, 'column'), label: textOf(element, 'label') }
            : {}),
        })
      }
      default:
        return keptProps(element, { key })
    }
  }

  /**
   * Binds the table's native parts inside `table` to the Root `host`, and again as they come, go
   * and change their attributes or property options.
   */
  function bindNative(
    table: HTMLElement,
    host: HTMLElement,
    instance: { readonly destroyed: boolean; commit(): void },
    bindPart: (slot: string, element: HTMLElement, props: Props) => Binding,
    scanned?: () => void,
  ) {
    const bound = new Map<
      HTMLElement,
      { slot: NativeSlot; props: Props; binding: Binding; restore: () => void }
    >()
    // Host disconnect stops the binding before the instance is destroyed in a later microtask.
    let stopped = false
    let queued = false
    const changedProperty = () => {
      if (queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        scan(true)
      })
    }
    const scan = (commit: boolean) => {
      if (stopped || instance.destroyed) return
      let changed = false
      const seen = new Set<HTMLElement>()
      for (const element of table.querySelectorAll<HTMLElement>(all)) {
        if (element.closest(root) !== host) continue
        const { slot, names } = slotOf.get(element.getAttribute('data-slot')!)!
        seen.add(element)
        const entry = bound.get(element)
        if (entry?.slot === slot) {
          const props = propsOf(slot, element)
          if (entry.props !== props) {
            entry.props = props
            entry.binding.update(props)
            changed = true
          }
          continue
        }
        if (entry) unbind(entry)
        const restore = watchProperties(element, names, changedProperty)
        const props = propsOf(slot, element)
        bound.set(element, { slot, props, binding: bindPart(slot, element, props), restore })
        changed = true
      }
      for (const [element, entry] of bound) {
        if (seen.has(element)) continue
        unbind(entry)
        bound.delete(element)
        changed = true
      }
      if (changed && commit) instance.commit()
      scanned?.()
    }
    scan(false)
    const observer = new MutationObserver(() => scan(true))
    observer.observe(table, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        ...new Set(['data-slot', 'value', 'label', 'column', 'column-index', ...rowAttributes]),
      ],
    })
    return {
      rescan: () => scan(true),
      stop() {
        stopped = true
        observer.disconnect()
        for (const entry of bound.values()) unbind(entry)
        bound.clear()
      },
    }
  }

  /** Refresh a control when its enclosing row, header or checkbox changes. */
  function following(
    name: string,
    selector: string,
    read: (element: HTMLElement) => object,
    attributes: string[],
  ) {
    return {
      options(host: HTMLElement) {
        const owner = closestOf(host, selector)
        return { key: keyOf(host), [name]: owner && read(owner) }
      },
      bind(_: HTMLElement, __: unknown, { host, refresh }: { host: HTMLElement; refresh(): void }) {
        const owner = closestOf(host, selector)
        if (!owner) return
        const observer = new MutationObserver(refresh)
        observer.observe(owner, { attributes: true, attributeFilter: attributes })
        return () => observer.disconnect()
      },
    }
  }

  return {
    native,
    bindNative,
    sectionOf,
    inRow: following('row', rows, rowOf, rowAttributes),
    inHeader: following('header', column, headerOf, ['column']),
    inCheckbox: following('checkbox', `${root}-row-checkbox,${selectAll}`, checkboxOf, [
      'disabled',
    ]),
  }
}
