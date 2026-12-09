import { Component, computed, input } from '@angular/core'
import {
  ScrollAreaCorner as ScrollAreaCornerPrimitive,
  ScrollAreaRoot as ScrollAreaRootPrimitive,
  ScrollAreaScrollbar as ScrollAreaScrollbarPrimitive,
  ScrollAreaThumb as ScrollAreaThumbPrimitive,
  ScrollAreaViewport as ScrollAreaViewportPrimitive,
} from '@hamur/ui-angular/scroll-area'
import {
  scrollAreaClassName,
  scrollAreaScrollbarClassName,
  scrollAreaThumbClassName,
  scrollAreaViewportClassName,
} from '../../styles/scroll-area.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiScrollBar orientation="horizontal">`: the Base UI scrollbar (`vertical` by default, as
 * React's), which writes the `data-orientation` its classes key on, with its thumb.
 */
@Component({
  selector: '[uiScrollBar]',
  imports: [ScrollAreaThumbPrimitive],
  hostDirectives: [
    {
      directive: ScrollAreaScrollbarPrimitive,
      inputs: ['orientation', 'keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scroll-area-scrollbar', '[class]': 'computedClass()' },
  template: `<div
    hamurScrollAreaThumb
    data-slot="scroll-area-thumb"
    [class]="thumbClassName"
  ></div>`,
})
class ScrollBar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly thumbClassName = scrollAreaThumbClassName
  protected readonly computedClass = computed(() =>
    cn(scrollAreaScrollbarClassName, this.userClass()),
  )
}

/**
 * `<div uiScrollArea>`: the Base UI root, whose template renders the viewport around
 * the content, a vertical `ScrollBar` and the corner, as base-vega's. A horizontal `ScrollBar` is
 * written in the content.
 */
@Component({
  selector: '[uiScrollArea]',
  imports: [ScrollAreaViewportPrimitive, ScrollAreaCornerPrimitive, ScrollBar],
  hostDirectives: [
    {
      directive: ScrollAreaRootPrimitive,
      inputs: ['overflowEdgeThreshold', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scroll-area', '[class]': 'computedClass()' },
  template: `
    <div hamurScrollAreaViewport data-slot="scroll-area-viewport" [class]="viewportClassName">
      <ng-content />
    </div>
    <div uiScrollBar></div>
    <div hamurScrollAreaCorner></div>
  `,
})
class ScrollArea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly viewportClassName = scrollAreaViewportClassName
  protected readonly computedClass = computed(() => cn(scrollAreaClassName, this.userClass()))
}

export { ScrollArea, ScrollBar }
