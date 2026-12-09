import {
  ElementRef,
  InjectionToken,
  booleanAttribute,
  computed,
  effect,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import {
  getPaginationControlState,
  getPaginationValueText,
  getPaginationValues,
} from '@hamur/ui-core'
import type { PaginationEntry, PaginationModel } from '@hamur/ui-core'
import {
  PAGINATION_ELLIPSIS_TEXT,
  getPaginationPageSizes,
  getPaginationPrimitiveModel,
  paginationPrimitive,
} from '@hamur/ui-dom/pagination'
import type { PaginationApi, PaginationPart } from '@hamur/ui-dom/pagination'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { useDisabledGuard } from '../internals/disabledGuard'
import { useObservedAttribute } from '../internals/labelableHooks'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

const optionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : numberAttribute(value)
const numberOr = (fallback: number) => (value: unknown) => optionalNumber(value) ?? fallback
const booleanOr = (fallback: boolean) => (value: unknown) =>
  value === undefined ? fallback : booleanAttribute(value)

export const toOptionalNumber = optionalNumber
export const toPage = (value: unknown) => numberAttribute(value)
export const toSiblingCount = numberOr(1)
export const toBoundaryCount = numberOr(1)
export const toFixedItems = booleanOr(true)
export const toHasNextPage = booleanOr(true)
export const toLoopFocus = booleanOr(true)
export const toNativeButton = booleanOr(true)
export const toFocusableWhenDisabled = booleanOr(true)

/** The entry of `hamurPaginationCollection` a part renders, so an Ellipsis knows its side. */
export const PAGINATION_ENTRY = new InjectionToken<Signal<PaginationEntry | undefined>>(
  'BaseUiPaginationEntry',
)

/** The model every part reads (the Root's page, page size and options), as a signal. */
export function injectPaginationModel(): Signal<PaginationModel> {
  const model = derived(injectRoot(paginationPrimitive), (instance, tracker) => {
    const { state, options } = instance.view(tracker)
    return getPaginationPrimitiveModel(state as never, options as never)
  })
  return computed(() => model().value)
}

/** The names the template gave: they replace the part's own, `aria-labelledby` may be bound. */
function injectNaming() {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return (authored: Record<string, string> = {}) => ({
    'aria-label': authored['aria-label'],
    'aria-labelledby': labelledBy() ?? authored['aria-labelledby'],
  })
}

export function injectPaginationRoot(owner: {
  getPageHref(): ((page: number) => string) | undefined
}): PartHooks {
  const root = injectRoot(paginationPrimitive)
  const direction = injectDirection()
  const naming = injectNaming()
  return {
    root,
    late: true,
    options: () => ({ getPageHref: owner.getPageHref() }),
    props(authored) {
      const rtl = direction() === 'rtl'
      untracked(() => (instanceOf(root).api as PaginationApi).setRtl(rtl))
      return naming(authored)
    },
  }
}

/** A control keeps the keys of a disabled one that stays focusable, which the roving group takes. */
function injectPaginationControl(
  owner: { focusableWhenDisabled?(): boolean },
  part: PaginationPart,
): PartHooks {
  const model = injectPaginationModel()
  const naming = injectNaming()
  const key = Symbol('pagination-control')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  useDisabledGuard(
    host,
    () => {
      const current = untracked(model)
      return part === 'item' ? current.disabled : getPaginationControlState(part, current).disabled
    },
    () => part === 'item' || (owner.focusableWhenDisabled?.() ?? true),
    { passKeys: true, focusOnPress: true },
  )
  return { props: (authored) => ({ key, ...naming(authored) }) }
}

export const injectPaginationItem = (owner: object) => injectPaginationControl(owner, 'item')
export const injectPaginationFirst = (owner: object) => injectPaginationControl(owner, 'first')
export const injectPaginationPrevious = (owner: object) =>
  injectPaginationControl(owner, 'previous')
export const injectPaginationNext = (owner: object) => injectPaginationControl(owner, 'next')
export const injectPaginationLast = (owner: object) => injectPaginationControl(owner, 'last')

export function injectPaginationEllipsis(_owner?: object): PartHooks {
  const entry = inject(PAGINATION_ENTRY, { optional: true })
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let managed: boolean | undefined
  useContent(
    host,
    () => PAGINATION_ELLIPSIS_TEXT,
    () => (managed ??= host.childNodes.length === 0),
  )
  return {
    props: () => {
      const current = entry?.()
      return { position: current?.type === 'ellipsis' ? current.position : undefined }
    },
  }
}

type Values = ReturnType<typeof getPaginationValues>
const valuesOf = new WeakMap<object, Signal<Values>>()

/** `{ page, totalPages, pageSize, start, end, itemCount }`, the Value's `values()`. */
export const injectPaginationValues = (owner: object) => valuesOf.get(owner)!

export function injectPaginationValue(owner: {
  children(): ((values: Values) => unknown) | undefined
}): PartHooks {
  const model = injectPaginationModel()
  const values = computed(() => getPaginationValues(model()))
  valuesOf.set(owner, values)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let ownContent: boolean | undefined
  useContent(
    host,
    () => {
      const children = owner.children()
      return typeof children === 'function' ? children(values()) : getPaginationValueText(model())
    },
    () => {
      ownContent ??= host.childNodes.length > 0
      return typeof owner.children() === 'function' || !ownContent
    },
  )
  return {}
}

/** Writes an `option` per size unless the template gave the select its own. */
export function injectPaginationPageSize(owner: {
  options(): readonly number[] | undefined
}): PartHooks {
  const sizes = derived(injectRoot(paginationPrimitive), (instance, tracker) => {
    const { state, options } = instance.view(tracker)
    const model = getPaginationPrimitiveModel(state as never, options as never)
    return {
      sizes: getPaginationPageSizes({ state, options }, owner.options()),
      value: model.pageSize,
    }
  })
  const host = inject<ElementRef<HTMLSelectElement>>(ElementRef).nativeElement
  let ownOptions: boolean | undefined
  let rendered = ''
  effect(() => {
    const { sizes: next, value } = sizes().value
    untracked(() => {
      ownOptions ??= host.childNodes.length > 0
      const selected = String(value)
      if (!ownOptions) {
        const key = next.join(',')
        if (key !== rendered) {
          rendered = key
          // The server DOM has no `replaceChildren`.
          while (host.firstChild) host.removeChild(host.firstChild)
          for (const size of next) {
            const option = host.ownerDocument.createElement('option')
            option.value = option.textContent = String(size)
            host.appendChild(option)
          }
        }
        for (const option of Array.from(host.querySelectorAll('option'))) {
          if (option.value === selected) option.setAttribute('selected', '')
          else option.removeAttribute('selected')
        }
      }
      if (host.value !== selected) host.value = selected
    })
  })
  // The selection is the element's; a `value` attribute on a select means nothing.
  return { attrs: () => ({ value: undefined }) }
}
