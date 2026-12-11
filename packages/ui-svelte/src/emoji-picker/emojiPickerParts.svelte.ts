import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useDirection } from '../internals/direction.svelte'
import { useFormControl } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

export function useEmojiPickerRootOptions(_uid: string, _own?: () => Props) {
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

export function useEmojiPickerRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
  inputRef: () => any,
) {
  return useFormControl(instance, uid, options, restProps, inputRef)
}

/** A part the author names with `aria-label` or `aria-labelledby`. */
export function useEmojiPickerNamed(slotProps: () => Props, restProps: () => Props): Hooked {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': restProps()['aria-label'],
      'aria-labelledby': restProps()['aria-labelledby'],
    }),
    rest: restProps,
  }
}

/** A keyed part the author names with `aria-label`. */
export function useEmojiPickerKeyedNamed(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  return {
    slot: () => ({ ...slotProps(), key: uid, 'aria-label': restProps()['aria-label'] }),
    rest: restProps,
  }
}
