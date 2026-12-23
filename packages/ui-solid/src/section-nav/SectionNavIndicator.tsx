import { Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getSectionNavPrehydrationScript } from '@hamur/ui-dom'
import { sectionNavPrimitive } from '@hamur/ui-dom/section-nav'
import type { SectionNavOptions } from '@hamur/ui-dom/section-nav'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { useIsHydrating } from '../internals/hydration'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/**
 * A bar or a pill placed over the active Link, hidden from assistive technology. Put it last in the
 * List and position it absolutely. It is `hidden` while no active Link is shown.
 * Renders an `<li>` element.
 */
export function SectionNavIndicator(props: SectionNavIndicatorProps): JSX.Element {
  const instance = useRootInstance(sectionNavPrimitive, 'SectionNav')
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  const script = () => {
    if (!hydrating() || !props.renderBeforeHydration) return undefined
    const { scrollActiveIntoView } = instance.options as unknown as SectionNavOptions
    return getSectionNavPrehydrationScript({ scrollActiveIntoView })
  }
  return (
    <>
      {usePart(instance, 'indicator', props as UsePartProps, 'li')}
      <Show when={script()}>
        <script nonce={csp().nonce} innerHTML={script()} />
      </Show>
    </>
  )
}

export interface SectionNavIndicatorState {
  /**
   * Whether a resize, not another active Link, is moving the Indicator.
   */
  resizing: boolean
}

export interface SectionNavIndicatorProps
  extends
    PartProps<SectionNavIndicatorState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to place the Indicator, and scroll the List to the active Link, from the server HTML
   * before the page hydrates.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace SectionNavIndicator {
  export type State = SectionNavIndicatorState
  export type Props = SectionNavIndicatorProps
}
