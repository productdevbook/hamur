import { runInInjectionContext, signal } from '@angular/core'
import type { Signal, WritableSignal } from '@angular/core'
import { useRef } from 'react'
import type { BreadcrumbEntry } from '@hamur/ui-core'
import { Fragment, createElement } from '@hamur/ui-behavior-tests/neutral'
import {
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbRoot,
  BreadcrumbSeparator,
} from '../../../../src/breadcrumb'
import { injectBreadcrumbEntries } from '../../../../src/breadcrumb/collection'
import { currentHostInjector } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'
import { useBound } from '../../boundHook'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

interface CollectionProps {
  items: readonly unknown[]
  maxItems?: number
  itemsBeforeCollapse?: number
  itemsAfterCollapse?: number
  children: (entry: BreadcrumbEntry, index: number) => unknown
}

interface CollectionInputs {
  items: WritableSignal<readonly unknown[]>
  maxItems: WritableSignal<number | undefined>
  itemsBeforeCollapse: WritableSignal<number>
  itemsAfterCollapse: WritableSignal<number>
  entries: Signal<BreadcrumbEntry[]>
}

/**
 * `Breadcrumb.Collection`: the entries of the directive's `injectBreadcrumbEntries`, whose
 * `ng-template` an element cannot provide; `children` is called for each entry, keyed by it, once
 * the Root's inputs are bound.
 */
function CollectionHost(props: CollectionProps) {
  const injector = currentHostInjector()
  const state = useRef<CollectionInputs | null>(null)
  if (!state.current) {
    const items = signal(props.items)
    const maxItems = signal(props.maxItems)
    const itemsBeforeCollapse = signal(1)
    const itemsAfterCollapse = signal(1)
    const entries = runInInjectionContext(injector, () =>
      injectBreadcrumbEntries({ items, maxItems, itemsBeforeCollapse, itemsAfterCollapse }),
    )
    state.current = { items, maxItems, itemsBeforeCollapse, itemsAfterCollapse, entries }
  }
  const inputs = state.current
  inputs.items.set(props.items)
  inputs.maxItems.set(props.maxItems)
  inputs.itemsBeforeCollapse.set(props.itemsBeforeCollapse ?? 1)
  inputs.itemsAfterCollapse.set(props.itemsAfterCollapse ?? 1)
  const entries = useBound(inputs.entries, injector) ?? []
  return entries.map((entry, index) =>
    createElement(Fragment, { key: entry.key }, props.children(entry, index)),
  )
}

export const Breadcrumb = {
  Root: part(BreadcrumbRoot, 'nav'),
  List: part(BreadcrumbList, 'ol'),
  Item: part(BreadcrumbItem, 'li'),
  Link: part(BreadcrumbLink, 'a'),
  Page: part(BreadcrumbPage, 'span'),
  Separator: part(BreadcrumbSeparator, 'li'),
  Ellipsis: part(BreadcrumbEllipsis, 'span'),
  Collection: { kind: 'host', fn: CollectionHost } satisfies HostDef,
}
