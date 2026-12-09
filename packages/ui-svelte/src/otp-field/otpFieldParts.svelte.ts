import { createAttachmentKey } from 'svelte/attachments'
import { provideCompositeList, useCompositeListItem } from '../internals/composite.svelte'
import { useDirection } from '../internals/direction.svelte'
import { nameComponent } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

nameComponent('otp-field', 'OTPField')

/**
 * The root's `renderer` option: the direction provider's value, the id of the first input, and the
 * Root's `aria-labelledby`. The inputs register with a composite list below the root, which gives
 * each its index.
 */
export function useOTPFieldRenderer(uid: string, restProps: () => Props) {
  provideCompositeList({
    getElementsRef: () => ({ current: [] }),
    getLabelsRef: () => undefined,
    onMapChange: () => {},
  })
  const direction = useDirection()
  return () => ({
    direction: direction.value,
    id: `base-ui-${uid}`,
    labelledBy: restProps()['aria-labelledby'] as string | undefined,
  })
}

/** An input is the `index`th item of the list its root provides. */
export function useOTPFieldInput(slotProps: () => Props, restProps: () => Props, _uid: string) {
  const item = useCompositeListItem(() => ({ guess: true }))
  const register = createAttachmentKey()
  const attach = (node: Element) => {
    item.ref(node)
    return () => item.ref(null)
  }
  return {
    slot: () => ({ ...slotProps(), key: item.index.value }),
    rest: () => ({ ...restProps(), [register]: attach }),
  }
}
