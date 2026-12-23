import type { AnyInstance } from '@hamur/ui-core'
import { createInstance } from '@hamur/ui-core/primitive/index'
import { bindPart } from '../../src/primitive'
import { sectionNavItemPrimitive, sectionNavPrimitive } from '../../src/section-nav'

type Props = Record<string, unknown>

export interface LinkSpec {
  text?: string
  href?: string | null
  active?: boolean
  'aria-current'?: string | boolean
  'aria-label'?: string
}

export const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0))
  })
/** The microtask that measures, then the checks a tick later. */
export const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/** A SectionNav rendered by hand: the parts' attributes written on real elements. */
export function createNavs() {
  const cleanups: (() => void)[] = []
  const host = { env: 'browser' as const, document }

  const bind = (instance: AnyInstance, slot: string, element: HTMLElement, initial: Props = {}) => {
    let props = initial
    const handle = instance.part(slot as never, props)
    const write = (attrs: Record<string, string | undefined>) => {
      for (const [name, value] of Object.entries(attrs)) {
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
    }
    const stop = handle.watch(
      () => props,
      (result) => write(result.attrs),
    )
    const unbind = bindPart(instance, slot, element, props)
    let isBound = true
    const unmount = () => {
      if (!isBound) return
      isBound = false
      stop()
      unbind()
    }
    cleanups.push(unmount)
    return {
      unmount,
      update(next: Props) {
        props = next
        write(handle.evaluate(props).attrs)
        unbind.update(props)
      },
    }
  }

  function nav(
    specs: LinkSpec[],
    {
      options = {},
      named = true,
      indicator = true,
      parent = document.body as Element,
    }: { options?: Props; named?: boolean; indicator?: boolean; parent?: Element } = {},
  ) {
    const instance = createInstance(sectionNavPrimitive, { host, options })
    const root = document.createElement('nav')
    if (named) root.setAttribute('aria-label', 'Repository')
    const list = document.createElement('ul')
    root.append(list)
    parent.append(root)

    const add = (spec: LinkSpec, before: Element | null = null) => {
      const item = document.createElement('li')
      const anchor = document.createElement('a')
      const { text = 'Section', href = '#section', active = false, ...rest } = spec
      if (href !== null) anchor.setAttribute('href', href)
      if (rest['aria-label']) anchor.setAttribute('aria-label', rest['aria-label'])
      anchor.append(text)
      item.append(anchor)
      list.insertBefore(item, before)
      const each = createInstance(sectionNavItemPrimitive, { host })
      const props = 'aria-current' in rest ? { 'aria-current': rest['aria-current'] } : {}
      const link = bind(each, 'link', anchor, { ...props, active })
      const itemPart = bind(each, 'root', item)
      return {
        item,
        anchor,
        setActive: (next: boolean) => link.update({ ...props, active: next }),
        remove() {
          link.unmount()
          itemPart.unmount()
          item.remove()
        },
      }
    }
    const links = specs.map((spec) => add(spec))
    const bar = document.createElement('li')
    if (indicator) {
      list.append(bar)
      bind(instance, 'indicator', bar)
    }
    const listPart = bind(instance, 'list', list)
    bind(instance, 'root', root)
    return { instance, root, list, bar, links, add, unmountList: listPart.unmount }
  }

  return {
    nav,
    bind,
    unmountAll() {
      for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
      document.body.replaceChildren()
    },
  }
}
