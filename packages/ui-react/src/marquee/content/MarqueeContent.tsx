'use client'
import * as React from 'react'
import { getMarqueeCopies } from '@hamur/ui-dom/marquee'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useMarqueeInstance } from '../root/MarqueeRoot'
import type { MarqueeRootState } from '../root/MarqueeRoot'

/**
 * The moving content, drawn once and then once more per copy needed to fill the Viewport; the
 * copies are hidden from assistive technology and left out of the tab order.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueeContent(componentProps: MarqueeContent.Props) {
  const copies = useSelect(useMarqueeInstance(), getMarqueeCopies)
  const { ref, ...copyProps } = componentProps
  const items = [<ContentElement key={0} index={0} componentProps={componentProps} />]
  for (let index = 1; index <= copies; index += 1) {
    items.push(<ContentElement key={index} index={index} componentProps={copyProps} />)
  }
  return <React.Fragment>{items}</React.Fragment>
}

function ContentElement(props: { index: number; componentProps: MarqueeContent.Props }) {
  return usePart(
    useMarqueeInstance(),
    'content',
    { ...props.componentProps, index: props.index } as UsePartProps,
    'div',
  )
}

export interface MarqueeContentState extends MarqueeRootState {}

export interface MarqueeContentProps extends BaseUIComponentProps<'div', MarqueeContentState> {}

export namespace MarqueeContent {
  export type State = MarqueeContentState
  export type Props = MarqueeContentProps
}
