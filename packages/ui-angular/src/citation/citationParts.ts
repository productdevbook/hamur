import { ElementRef, InjectionToken, computed, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import { citationPrimitive, getCitationText } from '@hamur/ui-dom/citation'
import { useContent } from '../internals/content'
import { createBaseUiId } from '../internals/ids'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

type Owner = Record<string, (() => unknown) | undefined>

/** A ListItem's source, which its BackLinks read. */
const CITATION_SOURCE = new InjectionToken<{ read?: Signal<string> }>('BaseUiCitationSource')

export const CITATION_SOURCE_PROVIDER = { provide: CITATION_SOURCE, useFactory: () => ({}) }

export function injectCitationRoot(_owner?: object): PartHooks {
  const baseId = `base-ui-${createBaseUiId()}`
  return { options: () => ({ baseId }) }
}

/** Writes the part's default text unless the template gave the host content of its own. */
function useCitationText(
  part: Parameters<typeof getCitationText>[0],
  props: () => object = () => ({}),
) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const root = injectRoot(citationPrimitive)
  const text = derived(root, (instance, tracker) => {
    const { state, options } = instance.view(tracker)
    return getCitationText(part, state, options, props())
  })
  let managed: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => (managed ??= host.childNodes.length === 0),
  )
}

const labelling = (authored: Record<string, string> = {}) => ({
  'aria-label': authored['aria-label'],
  'aria-labelledby': authored['aria-labelledby'],
})

export function injectCitationTrigger(owner: object): PartHooks {
  const { sources } = owner as Owner
  useCitationText('trigger', () => ({ sources: sources!() }))
  return { props: labelling }
}

export function injectCitationNoteRef(owner: object): PartHooks {
  const { source } = owner as Owner
  useCitationText('noteRef', () => ({ source: source!() }))
  return { props: labelling }
}

export function injectCitationTitle(_owner?: object): PartHooks {
  useCitationText('title')
  return {}
}

export function injectCitationPager(_owner?: object): PartHooks {
  return { props: labelling }
}

export function injectCitationListLink(_owner?: object): PartHooks {
  useCitationText('listLink')
  return {}
}

export function injectCitationListItem(owner: object): PartHooks {
  const holder = inject(CITATION_SOURCE, { self: true })
  holder.read = computed(() => (owner as Owner).source!() as string)
  return {}
}

export function injectCitationBackLink(owner: object): PartHooks {
  const holder = inject(CITATION_SOURCE, { optional: true })
  if (!holder) {
    throw new Error('Base UI: <Citation.BackLink> must be placed within <Citation.ListItem>.')
  }
  const { reference } = owner as Owner
  const source = () => holder.read?.()
  useCitationText('backLink', () => ({ source: source(), reference: reference!() }))
  return { props: (authored) => ({ ...labelling(authored), source: source() }) }
}
