import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import type { StepperApi, StepperItemRef } from '@hamur/ui-dom/stepper'
import { useLabelled } from '../clipboard/labelled'
import { useDirection } from '../internals/direction.svelte'
import { useFormContext } from '../internals/internals.svelte'
import { useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

export const itemKey = Symbol('StepperItem')

/** What the parts of an Item read: the Item's value and flags, new when one of them changes. */
export interface StepperItemOwner {
  readonly item: StepperItemRef
}

/** The Root's `formRef` is the nearest Form's registry, which the validation of a step reads. */
export function useStepperRootOptions(_uid: string) {
  const form = useFormContext()
  const formRef = {
    get current() {
      return form.form
    },
  }
  return () => ({ formRef })
}

/** The direction reaches the roving group; after every commit the value, the focus and the checks follow. */
export function useStepperRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  // A Stepper nested in a Panel is not in the Item around it.
  setContext(itemKey, undefined)
  if (instance.host.env === 'server') return restProps
  const { setRtl } = instance.api as unknown as RovingFocusRootApi
  const direction = useDirection()
  const write = () => {
    const rtl = direction.value === 'rtl'
    untrack(() => setRtl(rtl))
  }
  write()
  $effect.pre(write)
  const version = useSelect(instance, (state) => state.version)
  const value = useSelect(instance, (state) => state.value)
  $effect(() => {
    void [options(), version.value, value.value]
    untrack(() => (instance.api as unknown as StepperApi).sync())
  })
  return restProps
}

/** The author's `aria-label` and `aria-labelledby` name the List. */
export const useStepperList = (slotProps: () => Props, rest: () => Props): Hooked =>
  useLabelled(slotProps, rest)

/** An Item gives its parts its value and flags, and keeps one part for its life. */
export function useStepperItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const item = $derived.by(() => {
    const { value, disabled, optional } = slotProps()
    return { value, disabled, optional }
  })
  setContext(itemKey, {
    get item() {
      return item
    },
  } satisfies StepperItemOwner)
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

function ownerOf(optional: boolean) {
  const owner = getContext<StepperItemOwner | undefined>(itemKey)
  if (!owner && !optional) {
    throw new Error(
      'Base UI: StepperItemContext is missing. Stepper.Trigger, Indicator, Title, Description ' +
        'and Separator must be placed within <Stepper.Item>.',
    )
  }
  return owner
}

/** A part of an Item reads its Item; `id` is the part's, which the controller reads from the element. */
function useItemPart(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
  options: { optional?: boolean; id?: boolean } = {},
): Hooked {
  const owner = ownerOf(options.optional ?? false)
  return {
    slot: () => ({ ...slotProps(), item: owner?.item, key: uid }),
    rest: options.id && owner ? () => ({ ...rest(), id: rest().id ?? `base-ui-${uid}` }) : rest,
  }
}

export const useStepperIndicator = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useItemPart(slotProps, rest, uid)

export const useStepperSeparator = useStepperIndicator

export const useStepperTitle = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useItemPart(slotProps, rest, uid, { id: true })

export const useStepperDescription = useStepperTitle

export const useStepperTrigger = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useItemPart(slotProps, rest, uid, { optional: true, id: true })

/** The Title's state text and a Panel are parts of their own: one part each, with an id for the Panel. */
export function useStepperKeyed(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

export function useStepperPanel(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  return {
    slot: () => ({ ...slotProps(), key: uid }),
    rest: () => ({ ...rest(), id: rest().id ?? `base-ui-${uid}` }),
  }
}
