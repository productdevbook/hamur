import { createMemo, For, merge, omit, onSettled, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getMarqueeCopies } from '@hamur/ui-dom/marquee'
import type { MarqueeApi } from '@hamur/ui-dom/marquee'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMarqueeInstance } from './MarqueeRoot'
import type { MarqueeRootState } from './MarqueeRoot'

/**
 * The moving content, drawn once and then once more per copy needed to fill the Viewport; the
 * copies are hidden from assistive technology and left out of the tab order.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueeContent(props: MarqueeContentProps): JSX.Element {
  const copies = useSelect(useMarqueeInstance(), getMarqueeCopies)
  const copyProps = omit(props, 'ref')
  const indexes = createMemo(() => Array.from({ length: copies() }, (_, index) => index + 1))
  return (
    <>
      <MarqueeContentElement index={0} part={props} />
      <For each={indexes()}>
        {(index) => <MarqueeContentElement index={index} part={copyProps} />}
      </For>
    </>
  )
}

function MarqueeContentElement(host: { index: number; part: MarqueeContentProps }) {
  const instance = useMarqueeInstance()
  const own = merge(host.part, { index: host.index })
  const element = usePart(instance, 'content', own as UsePartProps, 'div')
  // A copy binds after the Root's last sync: the controller puts its animation in step on the next.
  if (host.index > 0) onSettled(() => untrack(() => (instance.api as unknown as MarqueeApi).sync()))
  return element
}

export interface MarqueeContentState extends MarqueeRootState {}

export interface MarqueeContentProps
  extends
    PartProps<MarqueeContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MarqueeContent {
  export type State = MarqueeContentState
  export type Props = MarqueeContentProps
}
