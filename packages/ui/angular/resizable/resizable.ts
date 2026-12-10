import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  SplitterPanel as SplitterPanelPrimitive,
  SplitterRoot as SplitterRootPrimitive,
  SplitterSeparator as SplitterSeparatorPrimitive,
} from '@hamur/ui-angular/splitter'
import {
  resizableHandleClassName,
  resizableHandleGripClassName,
  resizablePanelGroupClassName,
} from '../../styles/resizable.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiResizablePanelGroup orientation="vertical" [defaultValue]="{ top: 30, bottom: 70 }">`
 * around the `uiResizablePanel`s and `uiResizableHandle`s, with every Splitter input and output
 * passed through.
 */
@Directive({
  selector: '[uiResizablePanelGroup]',
  hostDirectives: [
    {
      directive: SplitterRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'orientation',
        'disabled',
        'step',
        'largeStep',
        'locale',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  host: { 'data-slot': 'resizable-panel-group', '[class]': 'computedClass()' },
})
class ResizablePanelGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(resizablePanelGroupClassName, this.userClass()),
  )
}

/** `<div uiResizablePanel value="nav" aria-label="Navigation" defaultSize="25%">`. */
@Directive({
  selector: '[uiResizablePanel]',
  hostDirectives: [
    {
      directive: SplitterPanelPrimitive,
      inputs: [
        'value',
        'id',
        'defaultSize',
        'minSize',
        'maxSize',
        'collapsible',
        'collapsedSize',
        'collapseThreshold',
        'resizeBehavior',
        'disabled',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'resizable-panel' },
})
class ResizablePanel {}

/** `<div uiResizableHandle withHandle>`: the line between two panels, with a grip if asked. */
@Component({
  selector: '[uiResizableHandle]',
  hostDirectives: [
    {
      directive: SplitterSeparatorPrimitive,
      inputs: ['primaryPanel', 'disabled', 'getAriaValueText', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'resizable-handle', '[class]': 'computedClass()' },
  template: `
    @if (withHandle()) {
      <div [class]="gripClassName"></div>
    }
  `,
})
class ResizableHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly withHandle = input(false, { transform: booleanAttribute })

  protected readonly gripClassName = resizableHandleGripClassName
  protected readonly computedClass = computed(() => cn(resizableHandleClassName, this.userClass()))
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
