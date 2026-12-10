import { createAttachmentKey } from 'svelte/attachments'
import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { RatingFieldLink } from '@hamur/ui-dom/rating'
import { useDirection } from '../internals/direction.svelte'
import { resolveFormatLocale } from '../internals/formatLocale'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useIsHydrating,
  useLabelableContext,
} from '../internals/internals.svelte'
import { nameComponent } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

nameComponent('rating', 'Rating')

/**
 * The Root's `direction` option, and the `locale` its names are formatted in: a fixed one until
 * hydrated, so the hydration renders what the server did.
 */
export function useRatingRootOptions(uid: string, authored: () => Props) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  const direction = useDirection()
  return () => ({
    direction: direction.value,
    locale: resolveFormatLocale(authored().locale, hydrating.value),
  })
}

/** The group is its Field's control: the link registers it once the DOM follows its value. */
export function useRatingRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new RatingFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: restProps().id ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, options().disabled]
      link.sync(input)
    })
  }
  return () => {
    const { inputRef: _inputRef, ...rest } = restProps()
    return rest
  }
}

/** A star is named by the author's `aria-label` or `aria-labelledby` when it has one. */
export function useRatingItem(slotProps: () => Props, restProps: () => Props): Hooked {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': restProps()['aria-label'],
      'aria-labelledby': restProps()['aria-labelledby'],
    }),
    rest: restProps,
  }
}

/** Clear is named by `aria-label`, `aria-labelledby` or its text, which a snippet shows only once rendered. */
export function useRatingClear(slotProps: () => Props, restProps: () => Props): Hooked {
  let hasText = $state.raw(false)
  const key = createAttachmentKey()
  return {
    slot: () => {
      const { 'aria-label': label, 'aria-labelledby': labelledBy } = restProps()
      return { ...slotProps(), named: label != null || labelledBy != null || hasText }
    },
    rest: () => ({
      ...restProps(),
      [key]: (node: HTMLElement) => {
        const read = () => (hasText = (node.textContent ?? '').trim() !== '')
        read()
        // The text of a later render (a snippet, a component) names Clear as well.
        const observer = new MutationObserver(read)
        observer.observe(node, { childList: true, characterData: true, subtree: true })
        return () => observer.disconnect()
      },
    }),
  }
}
