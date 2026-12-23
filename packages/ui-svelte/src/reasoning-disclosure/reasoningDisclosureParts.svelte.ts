import { getReasoningDisclosurePanelAnimationOverride } from '@hamur/ui-dom/reasoning-disclosure'
import { useInstance } from '../internals/primitive.svelte'
import { styleToText } from '../internals/render'

type Props = Record<string | symbol, any>

export function useReasoningDisclosurePanel(slotProps: () => Props, restProps: () => Props) {
  const instance = useInstance('reasoning-disclosure')!
  const rest = () => {
    const { id, style, ...others } = restProps()
    const out: Props = { ...others }
    if (id) out.id = id
    out.style = (state: unknown) => {
      const own = typeof style === 'function' ? style(state) : style
      // The override is the panel's `animation-name: none`, which wins over the author's style.
      return getReasoningDisclosurePanelAnimationOverride(instance)
        ? [styleToText(own), 'animation-name: none'].filter(Boolean).join(';')
        : own
    }
    return out
  }
  return { slot: slotProps, rest }
}
