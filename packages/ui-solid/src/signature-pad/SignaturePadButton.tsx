import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { signaturePadPrimitive, signaturePadTags } from '@hamur/ui-dom/signature-pad'
import type { PartProps } from '../internals/Element'
import { detachedInstance, instanceContext, usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

const RootContext = instanceContext(signaturePadPrimitive)

/** The instance of the Root the part is placed within, else a detached one of parts outside a Root. */
export function useSignaturePadInstance(): AnyInstance {
  const root = useContext(RootContext)
  if (root) return root
  const outside = detachedInstance(signaturePadPrimitive) as AnyInstance
  outside.update({ outside: true } as never)
  return outside
}

export interface SignaturePadButtonState {
  /**
   * Whether there is nothing to clear, undo or redo, or the pad is disabled or read-only.
   */
  disabled: boolean
}

export interface SignaturePadButtonProps
  extends
    PartProps<SignaturePadButtonState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the button stays focusable while unavailable, so focus stays on it after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

/** Clear, Undo and Redo: a button named by `labels` and the Field label. */
export function SignaturePadButton(
  slot: 'clear' | 'undo' | 'redo',
  props: SignaturePadButtonProps,
): JSX.Element {
  return usePart(useSignaturePadInstance(), slot, props as UsePartProps, signaturePadTags[slot])
}
