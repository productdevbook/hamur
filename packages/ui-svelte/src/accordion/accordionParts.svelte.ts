import { getAccordionPanelAnimationOverride } from '@hamur/ui-dom/accordion'
import { useInstance } from '../internals/primitive.svelte'
import { styleToText } from '../internals/render'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

/** An Item makes its instance with the Root's, and its value is a generated id until the author gives one. */
export function useAccordionItem(uid: string, authored: () => Props) {
  const root = useInstance('accordion')
  if (!root) {
    throw new Error(
      'Base UI: AccordionRootContext is missing. Accordion parts must be placed within <Accordion.Root>.',
    )
  }
  return () => ({ root, value: authored().value ?? `base-ui-${uid}` })
}

function useItem() {
  const item = useInstance('accordion-item')
  if (!item) {
    throw new Error(
      'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
    )
  }
  return item
}

export function useAccordionHeader(slotProps: () => Props, rest: () => Props): Hooked {
  useItem()
  return { slot: slotProps, rest }
}

/** An empty `id` takes the generated one, as the Panel's and the Trigger's do upstream. */
const ownId = (rest: () => Props) => rest().id || undefined

/** The trigger's id is a `base-ui-` one when the author gives none; the panel's is the primitive's. */
export function useAccordionTrigger(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  useItem()
  return { slot: slotProps, rest: () => ({ ...rest(), id: rest().id || `base-ui-${uid}` }) }
}

export function useAccordionPanel(slotProps: () => Props, rest: () => Props): Hooked {
  const item = useItem()
  return {
    slot: slotProps,
    rest: () => {
      const { style, ...others } = rest()
      return {
        ...others,
        id: ownId(rest),
        // The override is the panel's `animation-name: none`, which wins over the author's style.
        style: (state: unknown) => {
          const own = typeof style === 'function' ? style(state) : style
          return getAccordionPanelAnimationOverride(item)
            ? [styleToText(own), 'animation-name: none'].filter(Boolean).join(';')
            : own
        },
      }
    },
  }
}
