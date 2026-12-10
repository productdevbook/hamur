import {
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core'
import { getRatingValueText } from '@hamur/ui-core'
import type { RatingApi } from '@hamur/ui-dom/rating'
import {
  RatingFieldLink,
  isRatingClearNamed,
  ratingModel,
  ratingPrimitive,
} from '@hamur/ui-dom/rating'
import { FieldsetRoot } from '../fieldset/parts'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType } from '../internals/hiddenInputs'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotInput } from '../internals/slotInput'
import { injectFormatLocale } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

export const toOptionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : numberAttribute(value)

export const toNullableNumber = (value: unknown) =>
  value === undefined ? undefined : (toOptionalNumber(value) ?? null)

/** The group is its Field's control, as a radio group is; the hidden input that submits it follows the Root. */
export function injectRatingRoot(owner: Owner): PartHooks {
  const root = injectRoot(ratingPrimitive)
  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const fieldset = inject(FieldsetRoot, { optional: true })
  const direction = injectDirection()
  const formatLocale = injectFormatLocale(() => owner.locale())
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = injectModel(root, (state, options) => ratingModel(state, options).value)
  const input = computed(() => ({
    id: owner.id() ?? root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
    legendId: fieldset?.legendId(),
  }))
  const link = lazy(() => new RatingFieldLink(instanceOf(root)))
  effect(() => link().write(input()))
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next)
  })
  const hidden = injectSlotInput(root, 'input', () => ({
    type: hiddenInputType(
      own.provided,
      own.name ?? owner.name(),
      undefined,
      owner.required(),
      owner.inputRef(),
    ),
  }))
  effect(() => {
    const ref = owner.inputRef()
    untracked(() => toRef(ref)?.set(hidden))
  })
  own.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    toRef(untracked(owner.inputRef))?.set(null)
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
  })
  return {
    root,
    ownField: true,
    late: true,
    options: () => ({ direction: direction(), locale: formatLocale() }),
    // The Field's label names the group after the first commit: the name is checked again then.
    bound(instance, element) {
      const win = element.ownerDocument.defaultView
      if (!win) return
      const check = () =>
        (instance.api as unknown as RatingApi).controller.checkName(
          element.getAttribute('aria-labelledby') ?? element.getAttribute('aria-label'),
        )
      const observer = new win.MutationObserver(check)
      observer.observe(element, {
        attributes: true,
        attributeFilter: ['aria-labelledby', 'aria-label'],
      })
      return () => observer.disconnect()
    },
  }
}

/** A star is named by `aria-labelledby` when the template gives one. */
export function injectRatingItem(_owner: object): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

/** The text of the host's content, followed by a `MutationObserver`; the server reads it as well. */
function useTextContent(host: HTMLElement) {
  const version = signal(0)
  const win = host.ownerDocument.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    const observer = new win.MutationObserver(() => version.update((count) => count + 1))
    observer.observe(host, { childList: true, characterData: true, subtree: true })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  return () => (void version(), host.textContent)
}

/** Clear keeps `labels.clear` unless the template names it: an `aria-label` (the part's own is not one), an `aria-labelledby` or text. */
export function injectRatingClear(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const label = useObservedAttribute(host, 'aria-label')
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  const text = useTextContent(host)
  const own = injectModel(
    injectRoot(ratingPrimitive),
    (state, options) => ratingModel(state, options).labels.clear,
  )
  return {
    props: () => {
      const given = label()
      return {
        named: isRatingClearNamed({
          label: given !== null && given !== own().value ? given : null,
          labelledBy: labelledBy(),
          text: text(),
        }),
      }
    },
  }
}

/** The text is `children(value, previewValue)` or "3 out of 5"; content the template gives replaces the default. */
export function injectRatingValue(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(injectRoot(ratingPrimitive), ratingModel)
  let ownContent: boolean | undefined
  useContent(
    host,
    () => {
      const children = owner.children()
      const current = model().value
      return typeof children === 'function'
        ? children(current.value, current.previewValue)
        : getRatingValueText(current)
    },
    () => {
      ownContent ??= host.childNodes.length > 0
      return typeof owner.children() === 'function' || !ownContent
    },
  )
  return {}
}
