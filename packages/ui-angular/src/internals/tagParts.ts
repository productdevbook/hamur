import { ElementRef, InjectionToken, afterNextRender, computed, inject } from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getTagPartTag, warnTagPartOutsideTag } from '@hamur/ui-dom/tag-list'
import type { TagPartTag } from '@hamur/ui-dom/tag-list'
import { useContent } from './content'
import { newKey } from './ids'
import { useObservedAttribute } from './labelableHooks'
import type { PartHooks } from './primitive'

interface Owner {
  [member: string]: any
}

type TagComponent = 'TagGroup' | 'TagsInput'

/** The Tag a part is placed in, which the Tag fills once its inputs are bound. */
export interface TagPartHolder {
  tag?: Signal<TagPartTag>
}

export const TAG_PART = new InjectionToken<TagPartHolder>('BaseUiTagPart')

export const provideTagPart: Provider = { provide: TAG_PART, useFactory: () => ({}) }

export { toTrueBoolean } from './defaultInputs'

const sameTag = (a: TagPartTag, b: TagPartTag) =>
  a.key === b.key &&
  Object.is(a.value, b.value) &&
  a.label === b.label &&
  a.disabled === b.disabled &&
  a.removable === b.removable &&
  a.selectable === b.selectable

/** A Tag: a part of its own key that gives the parts inside it its `TagPartTag`. */
export function injectTag(
  owner: Owner,
  defaults: { disabled: boolean; removable: boolean; selectable?: boolean | undefined },
): PartHooks {
  const key = newKey()
  inject(TAG_PART).tag = computed(
    () =>
      getTagPartTag(
        {
          key,
          value: owner.value(),
          label: owner.label(),
          disabled: owner.disabled(),
          removable: owner.removable(),
          selectable: owner.selectable?.(),
        },
        defaults,
      ),
    { equal: sameTag },
  )
  return { props: () => ({ key }) }
}

/** A part placed in a Tag: its own key and the `tag` of the Tag around it. */
export function injectTagPart(component: TagComponent, slot: string): PartHooks {
  const holder = inject(TAG_PART, { optional: true })
  const key = newKey()
  // Never present outside a Tag, so the primitive's bind never warns.
  if (slot === 'tagEditInput' && !holder) {
    afterNextRender(() => warnTagPartOutsideTag(component, 'TagEditInput'))
  }
  return { props: () => ({ key, tag: holder?.tag?.() }) }
}

/** The TagText: the value as its text unless the template gave it content. */
export function injectTagText(component: TagComponent): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const holder = inject(TAG_PART, { optional: true })
  let managed: boolean | undefined
  useContent(
    host,
    () => (holder?.tag ? String(holder.tag().value) : undefined),
    () => (managed ??= host.childNodes.length === 0),
  )
  return injectTagPart(component, 'tagText')
}

/**
 * The names the template wrote, which the development check reads: `aria-label` as it is on the
 * element and, unless the part writes its own (the List's Field label), `aria-labelledby` too.
 */
export function injectNaming(host: HTMLElement, observeLabelledBy = true) {
  const label = useObservedAttribute(host, 'aria-label')
  const labelledBy = observeLabelledBy ? useObservedAttribute(host, 'aria-labelledby') : undefined
  return (authored: Record<string, string> = {}) => ({
    'aria-label': label() ?? authored['aria-label'],
    'aria-labelledby': labelledBy?.() ?? authored['aria-labelledby'],
  })
}
