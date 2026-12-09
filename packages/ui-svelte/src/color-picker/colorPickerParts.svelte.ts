import { getContext, setContext, tick, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { ColorPickerFieldLink, getColorPickerModelOf } from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { useDirection } from '../internals/direction.svelte'
import { resolveFormatLocale } from '../internals/formatLocale'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useIsHydrating,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { attach, useInstance, useSelect } from '../internals/primitive.svelte'
import { usePopoverRootContext } from '../popover/context'

type Props = Record<string | symbol, any>

/** The picker the parts are placed within; the error is the one `usePart` gives a missing Root. */
export function useColorPickerInstance() {
  const instance = useInstance('color-picker')
  if (!instance) {
    throw new Error(
      'Base UI: ColorPickerRootContext is missing. ColorPicker parts must be placed within <ColorPicker.Root>.',
    )
  }
  return instance
}

/** The model of the enclosing `ColorPicker.Root` and its actions; `undefined` outside one. */
export function useColorPickerBinding() {
  const instance = useInstance('color-picker')
  if (!instance) return undefined
  const model = useSelect(instance, getColorPickerModelOf as never)
  return {
    get model() {
      return model.value as ReturnType<typeof getColorPickerModelOf>
    },
    get actions() {
      return (instance.api as unknown as ColorPickerApi).actions
    },
  }
}

const sharedKey = Symbol('color-picker-shared')

/** What the Root outside the Popover shares with the picker inside it: its instance, for the popup's open change. */
export interface ColorPickerRootShared {
  instance: AnyInstance | undefined
}

export function provideColorPickerShared(): ColorPickerRootShared {
  const shared: ColorPickerRootShared = { instance: undefined }
  setContext(sharedKey, shared)
  return shared
}

/**
 * The Root's internal options: the popup's open state and element, the text direction, the locale
 * to format with (a fixed one until hydrated, so the hydration renders what the server did) and
 * the Root's own names, which name the popup and the range inputs.
 */
export function useColorPickerRootOptions(uid: string, authored: () => Props, rest: () => Props) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  const direction = useDirection()
  const store = usePopoverRootContext()
  const open = store.use('open')
  const getPopup = () => store.context.popupRef.current
  return () => ({
    open: open.value,
    direction: direction.value,
    formatLocale: resolveFormatLocale(authored().locale, hydrating.value),
    ariaLabel: rest()['aria-label'],
    ariaLabelledBy: rest()['aria-labelledby'],
    getPopup,
  })
}

/** The Root is its Field's control: the link registers the color and follows each commit. */
export function useColorPickerRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const shared = getContext<ColorPickerRootShared | undefined>(sharedKey)
  if (shared) shared.instance = instance
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new ColorPickerFieldLink(instance)
  const model = useView(instance, (view) => getColorPickerModelOf(view.state, view.options))
  const input = $derived({
    id: (restProps().id as string | undefined) ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [model.value, options(), labelable.labelId]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
  return () => {
    const { inputRef: _inputRef, ...rest } = restProps()
    return rest
  }
}

/** The EyeDropper counts as named by its rendered text, read once mounted. */
export function useColorPickerEyeDropper(slotProps: () => Props, rest: () => Props) {
  let hasText = $state(false)
  const named = $derived(
    rest()['aria-label'] != null || rest()['aria-labelledby'] != null || hasText,
  )
  const binding = (node: Element) => {
    hasText = (node.textContent ?? '').trim() !== ''
    return () => {}
  }
  return {
    slot: () => ({ ...slotProps(), named }),
    rest: () => ({ ...rest(), [attach]: binding }),
  }
}

/** The Area, the sliders, the Wheel and Input are linked to the picker's instance. */
export function useColorPickerScopeOptions(_uid: string) {
  const root = useColorPickerInstance()
  return () => ({ root })
}

const thumbKey = Symbol('color-picker-thumb')

interface ThumbContext {
  getAriaValueText(): ((...args: any[]) => string) | undefined
}

export const useColorPickerThumbContext = () => getContext<ThumbContext>(thumbKey)

/** A thumb's own `getAriaValueText` goes to its inputs, which render after its children. */
function useScopeThumb(
  scope: string,
  context: string,
  part: string,
  parent: string,
  uid: string,
  slotProps: () => Props,
  rest: () => Props,
) {
  if (!useInstance(scope)) {
    throw new Error(
      `Base UI: ${context}Context is missing. ColorPicker.${part} must be placed within <ColorPicker.${parent}>.`,
    )
  }
  useIdScope(uid)
  setContext(thumbKey, { getAriaValueText: () => rest().getAriaValueText } satisfies ThumbContext)
  return {
    slot: slotProps,
    rest: () => {
      const { getAriaValueText: _text, ...others } = rest()
      return others
    },
  }
}

export const useColorPickerAreaThumb = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useScopeThumb('color-picker-area', 'ColorPickerArea', 'AreaThumb', 'Area', uid, slotProps, rest)

export const useColorPickerSliderThumb = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useScopeThumb(
    'color-picker-channel-slider',
    'ColorPickerChannelSlider',
    'ChannelSliderThumb',
    'ChannelSlider',
    uid,
    slotProps,
    rest,
  )

export const useColorPickerWheelThumb = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useScopeThumb(
    'color-picker-wheel',
    'ColorPickerWheel',
    'WheelThumb',
    'Wheel',
    uid,
    slotProps,
    rest,
  )

// A change the picker did not accept must not stay in the element.
function putBack(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  void tick().then(() => {
    const expected = Number(input.getAttribute('aria-valuenow'))
    if (input.valueAsNumber !== expected) input.value = String(expected)
  })
}

/** A thumb's range input is labelled by itself: its id is also the slot's `inputId`. */
export function useColorPickerScopeInput(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({ ...slotProps(), inputId: rest().id }),
    rest: () => ({ ...rest(), oninput: putBack, onchange: putBack }),
  }
}
