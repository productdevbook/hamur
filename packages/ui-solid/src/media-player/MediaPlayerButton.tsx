import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { useMediaPlayerInstance } from './MediaPlayerRoot'

export interface MediaPlayerButtonProps<State>
  extends
    PartProps<State>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the button stays focusable while disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/** A media button: a native button named by its text, a name prop or what its press does next. */
export function useMediaPlayerButton(
  props: MediaPlayerButtonProps<any> & { amount?: number | undefined },
  part: string,
  slot: string,
): JSX.Element {
  const instance = useMediaPlayerInstance(part)
  return usePart(instance, slot, withChildrenText(props, instance, slot) as UsePartProps, 'button')
}
