'use client'
import * as React from 'react'
import { getSectionNavPrehydrationScript } from '@hamur/ui-dom'
import { sectionNavPrimitive } from '@hamur/ui-dom/section-nav'
import type { SectionNavOptions } from '@hamur/ui-dom/section-nav'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

const RootContext = instanceContext(sectionNavPrimitive)

/**
 * A bar or a pill placed over the active Link, hidden from assistive technology. Put it last in the
 * List and position it absolutely. It is `hidden` while no active Link is shown.
 * Renders an `<li>` element.
 */
export function SectionNavIndicator(props: SectionNavIndicator.Props) {
  const instance = useRootInstance(RootContext, 'SectionNav')
  // The script places the Indicator before React hydrates the server's hidden one.
  const element = usePart(instance, 'indicator', { ...props, suppressHydrationWarning: true }, 'li')
  if (!element) return null
  const { scrollActiveIntoView } = instance.options as unknown as SectionNavOptions
  return (
    <React.Fragment>
      {element}
      {props.renderBeforeHydration && (
        <PrehydrationScript script={getSectionNavPrehydrationScript({ scrollActiveIntoView })} />
      )}
    </React.Fragment>
  )
}

export interface SectionNavIndicatorState {
  /**
   * Whether a resize, not another active Link, is moving the Indicator.
   */
  resizing: boolean
}

export interface SectionNavIndicatorProps extends BaseUIComponentProps<
  'li',
  SectionNavIndicatorState
> {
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
