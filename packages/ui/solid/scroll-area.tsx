import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ScrollArea as ScrollAreaPrimitive } from '@hamur/ui-solid/scroll-area'
import type { ScrollAreaRootProps, ScrollAreaScrollbarProps } from '@hamur/ui-solid/scroll-area'
import {
  scrollAreaClassName,
  scrollAreaScrollbarClassName,
  scrollAreaThumbClassName,
  scrollAreaViewportClassName,
} from '../styles/scroll-area.ts'
import { cn } from '../styles/utils.ts'

// The root renders the viewport around its children, a vertical scrollbar and the corner, as in
// base-vega, so the children are elements, not a function of the root's state; a horizontal
// `ScrollBar` is added as a child.
function ScrollArea(props: Omit<ScrollAreaRootProps, 'children'> & { children?: JSX.Element }) {
  const rest = omit(props, 'class', 'children')
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      class={cn(scrollAreaClassName, props.class)}
      {...rest}
    >
      <ScrollAreaPrimitive.Viewport
        data-slot="scroll-area-viewport"
        class={scrollAreaViewportClassName}
      >
        {props.children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

function ScrollBar(props: ScrollAreaScrollbarProps) {
  const rest = omit(props, 'class', 'orientation')
  const orientation = () => props.orientation ?? 'vertical'
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation()}
      orientation={orientation()}
      class={cn(scrollAreaScrollbarClassName, props.class)}
      {...rest}
    >
      <ScrollAreaPrimitive.Thumb data-slot="scroll-area-thumb" class={scrollAreaThumbClassName} />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { ScrollArea, ScrollBar }
