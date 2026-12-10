import { Directive, Input, inject, signal } from '@angular/core'
import type { Type } from '@angular/core'
import type { PaginationEntry } from '@hamur/ui-core'
import { createElement } from '@hamur/ui-behavior-tests/neutral'
import {
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationNext,
  PaginationPageSize,
  PaginationPrevious,
  PaginationRoot,
  PaginationStatus,
  PaginationValue,
} from '../../../../src/pagination'
import { PAGINATION_ENTRY } from '../../../../src/pagination/paginationParts'
import { converter, currentHostInjector } from '../../adapter'
import { useBound } from '../../boundHook'
import type { HostDef, PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

/** Gives the parts of one entry the entry, as each view of `hamurPaginationCollection` does. */
@Directive({
  selector: 'base-ui-test-pagination-entry',
  providers: [
    {
      provide: PAGINATION_ENTRY,
      useFactory: () => inject(PaginationEntryScope).current.asReadonly(),
    },
  ],
})
class PaginationEntryScope {
  readonly current = signal<PaginationEntry | undefined>(undefined)
  // A decorated input is in the directive's definition from its declaration; a signal input is not
  // always there when the renderer lists the inputs, and the entry was then never bound.
  @Input() set entry(value: PaginationEntry | undefined) {
    this.current.set(value)
  }
}

const ENTRY = { ...part(PaginationEntryScope, 'div'), noElement: true } satisfies PartDef

/** `Pagination.Collection`: renders `children` for each entry of the range, keyed by the entry. */
function CollectionHost(props: { children: (entry: PaginationEntry, index: number) => unknown }) {
  const injector = currentHostInjector()
  const entries = useBound(() => injector.get(PaginationRoot).model().entries, injector) ?? []
  return entries.map((entry, index) =>
    createElement(ENTRY, { key: entry.key, entry }, props.children(entry, index)),
  )
}

/** A control is a link when the root has `getPageHref`: the template applies it to an `a`. */
function control(directive: Type<unknown>): HostDef {
  const button = part(directive, 'button')
  const link = part(directive, 'a')
  return {
    kind: 'host',
    fn(props: Record<string, unknown>) {
      const injector = currentHostInjector()
      const getPageHref = useBound(() => injector.get(PaginationRoot).getPageHref(), injector)
      const { children, ...rest } = props
      return converter.build(getPageHref ? link : button, rest, [children ?? []].flat(), null)
    },
  }
}

export const Pagination = {
  Root: part(PaginationRoot, 'nav', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onPageSizeChange: ['pageSizeChange', (event) => [event.pageSize, event.details]],
  }),
  Collection: { kind: 'host', fn: CollectionHost } satisfies HostDef,
  Item: control(PaginationItem),
  First: control(PaginationFirst),
  Previous: control(PaginationPrevious),
  Next: control(PaginationNext),
  Last: control(PaginationLast),
  Ellipsis: part(PaginationEllipsis, 'span'),
  Value: part(PaginationValue, 'span'),
  Status: part(PaginationStatus, 'div'),
  PageSize: part(PaginationPageSize, 'select'),
}
