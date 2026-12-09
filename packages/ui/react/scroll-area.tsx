'use client'

import { ScrollArea as ScrollAreaPrimitive } from '@hamur/ui-react/scroll-area'
import {
  scrollAreaClassName,
  scrollAreaScrollbarClassName,
  scrollAreaThumbClassName,
  scrollAreaViewportClassName,
} from '../styles/scroll-area.ts'
import { cn } from '../styles/utils.ts'

// The root renders the viewport around its children, a vertical scrollbar and the corner, as in
// base-vega; a horizontal `ScrollBar` is added as a child.
function ScrollArea({ className, children, ...props }: ScrollAreaPrimitive.Root.Props) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn(scrollAreaClassName, className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        data-slot="scroll-area-viewport"
        className={scrollAreaViewportClassName}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

function ScrollBar({
  className,
  orientation = 'vertical',
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(scrollAreaScrollbarClassName, className)}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        className={scrollAreaThumbClassName}
      />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { ScrollArea, ScrollBar }
