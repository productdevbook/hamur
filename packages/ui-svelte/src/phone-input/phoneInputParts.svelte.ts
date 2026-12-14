import { getContext, setContext, untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { phoneInputModel } from '@hamur/ui-dom/phone-input'
import {
  provideLabelable,
  useIdScope,
  useLabelableContext,
  useLabelableId,
} from '../internals/internals.svelte'
import { useFormControl } from '../internals/primitive-form.svelte'
import { nameComponent, normalizeProps, useInstance } from '../internals/primitive.svelte'
import { useOptionItem } from '../internals/options.svelte'
import { useRootCommit, useRootRendering } from '../combobox/comboboxParts.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }
type HiddenRef = (node: HTMLElement | null) => void

nameComponent('phone-input', 'PhoneInput')

const hiddenKey = Symbol('PhoneInputHiddenInput')
const triggerKey = Symbol('PhoneInputTrigger')

/** The ref of the hidden input of the number the Root renders last: it is the Field's input too. */
export const usePhoneInputHiddenRef = () => getContext<HiddenRef>(hiddenKey)

const requireInstance = () => {
  const instance = useInstance('combobox')
  if (!instance) {
    throw new Error(
      'Base UI: PhoneInputRootContext is missing. PhoneInput parts must be placed within <PhoneInput.Root>.',
    )
  }
  return instance
}

/**
 * The options the popup layer adds: the labelable scope that names the Input (a Field's, or the
 * Root's own outside one), `hasValueChangeHandler`, and the renderer's `rendering` flag, which holds
 * the runtime's effects until the root has rendered.
 */
export function usePhoneInputRootOptions(options: () => Props, uid: string) {
  useIdScope(uid)
  if (!useLabelableContext().provided) provideLabelable()
  const rendering = useRootRendering()
  return () => ({
    hasValueChangeHandler: options().onValueChange !== undefined,
    renderer: { rendering: rendering() },
  })
}

/**
 * The Root's Field side on its group element. Its parts own the focus (the Input holds it, the
 * Root's `focus` does not bubble), so the Field hears the Root's `focusin` and `focusout`.
 */
export function usePhoneInputRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useRootCommit(instance)
  const own = () => normalizeProps(restProps())
  const control = useFormControl(
    instance,
    uid,
    options,
    () => ({ ...own(), onfocus: own().onfocusin, onblur: own().onfocusout }),
    () => options().inputRef,
  )
  setContext(hiddenKey, control.inputRef)
  return {
    tag: 'div',
    rest: () => {
      const { onfocus, onblur } = own()
      const rest = control.rest()
      return { ...rest, onfocus, onblur, onfocusin: rest.onfocus, onfocusout: rest.onblur }
    },
  }
}

/** The Trigger's parts read their placement from it. */
export function usePhoneInputTrigger() {
  setContext(triggerKey, true)
  return () => ({})
}

/** The text is the Root's: the Input writes only the first text, the controller every later one. */
export function usePhoneInputInput(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  useIdScope(uid)
  const instance = requireInstance()
  useLabelableId({ id: () => restProps().id })
  const initialText = untrack(
    () => phoneInputModel(instance.state as never, instance.options as never).text,
  )
  const key = createAttachmentKey()
  // The first text is the element's default, whose caret an engine leaves at the start; a value write puts it at the end.
  const placeCaret = (element: HTMLInputElement) => {
    if (element.value === initialText && activeElement(ownerDocument(element)) !== element) {
      element.setSelectionRange(initialText.length, initialText.length)
    }
  }
  return {
    slot: slotProps,
    rest: () => ({ ...restProps(), defaultValue: initialText, [key]: placeCaret }),
  }
}

/** Where a calling code is: in an item, in the Trigger, or beside the Input. */
export const usePhoneInputPlacement = () =>
  useOptionItem() ? 'item' : getContext<boolean>(triggerKey) ? 'trigger' : 'outside'

/** The Value: the country's name, or the placeholder. */
export function usePhoneInputValue(slotProps: () => Props, restProps: () => Props): Hooked {
  requireInstance()
  return { slot: slotProps, rest: restProps }
}

/** The Flag of the country, or of the item it is in. */
export function usePhoneInputFlag(slotProps: () => Props, restProps: () => Props): Hooked {
  requireInstance()
  const item = useOptionItem()
  return {
    slot: () => ({ ...slotProps(), region: item ? (item.value as string) : undefined }),
    rest: restProps,
  }
}

/** The calling code of the country, or of the item it is in, placed in the Trigger, an item or beside the Input. */
export function usePhoneInputCallingCode(slotProps: () => Props, restProps: () => Props): Hooked {
  requireInstance()
  const placement = usePhoneInputPlacement()
  const item = useOptionItem()
  return {
    slot: () => ({
      ...slotProps(),
      region: item ? (item.value as string) : undefined,
      placement,
    }),
    rest: restProps,
  }
}
