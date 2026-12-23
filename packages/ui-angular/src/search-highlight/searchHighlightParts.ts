import { ElementRef, computed, inject } from '@angular/core'
import type { SearchHighlightState } from '@hamur/ui-core'
import { fieldsetPrimitive } from '@hamur/ui-core/fieldset'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import {
  searchHighlightCountText,
  searchHighlightPrimitive,
  searchHighlightSearch,
} from '@hamur/ui-dom/search-highlight'
import { provideMutedField } from '../date-picker/context'
import { useContent } from '../internals/content'
import { DEFAULT_FORM_CONTEXT, FORM_CONTEXT } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'

/** The search is no field of a form: it takes nothing of a Field, Form or Fieldset around it. */
export const searchBoundary = [
  ...provideMutedField(false),
  { provide: FORM_CONTEXT, useValue: DEFAULT_FORM_CONTEXT },
  { provide: tokenOf(fieldsetPrimitive), useValue: null },
]

const statuses = new WeakMap<HTMLElement, HTMLElement>()

export function injectSearchHighlightRoot(_owner?: object): PartHooks {
  const root = injectRoot(searchHighlightPrimitive)
  const status = injectSlotElement(root, 'status', 'div')
  statuses.set(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, status.element)
  return { root }
}

export const appendSearchHighlightStatus = (host: HTMLElement) =>
  host.appendChild(statuses.get(host)!)

export function injectSearchHighlightCount(owner: {
  children(): ((state: SearchHighlightState) => unknown) | undefined
  state(): SearchHighlightState
}): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(injectRoot(searchHighlightPrimitive), searchHighlightCountText)
  let hasContent: boolean | undefined
  useContent(
    host,
    () => {
      const children = owner.children()
      return children ? children(owner.state()) : text().value
    },
    () => {
      hasContent ??= host.childNodes.length > 0
      return owner.children() !== undefined || !hasContent
    },
  )
  return {}
}

export function injectSearchHighlightStep(_owner?: object): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

export function injectSearchHighlightSearch(): PartHooks {
  const owner = injectRoot(searchHighlightPrimitive)
  const query = injectModel(owner, (state) => (state as { query: string }).query)
  const bound = computed(() => {
    query()
    return getBoundOptions(instanceOf(owner), searchHighlightSearch)
  })
  return { options: bound }
}
