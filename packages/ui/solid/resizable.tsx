import { Show, omit } from 'solid-js'
import { Splitter as SplitterPrimitive } from '@hamur/ui-solid/splitter'
import type {
  SplitterPanelProps,
  SplitterRootProps,
  SplitterSeparatorProps,
} from '@hamur/ui-solid/splitter'
import {
  resizableHandleClassName,
  resizableHandleGripClassName,
  resizablePanelGroupClassName,
} from '../styles/resizable.ts'
import { cn } from '../styles/utils.ts'

function ResizablePanelGroup(props: SplitterRootProps) {
  const rest = omit(props, 'class')
  return (
    <SplitterPrimitive.Root
      data-slot="resizable-panel-group"
      class={cn(resizablePanelGroupClassName, props.class)}
      {...rest}
    />
  )
}

function ResizablePanel(props: SplitterPanelProps) {
  return <SplitterPrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle(props: SplitterSeparatorProps & { withHandle?: boolean }) {
  const rest = omit(props, 'class', 'withHandle', 'children')
  return (
    <SplitterPrimitive.Separator
      data-slot="resizable-handle"
      class={cn(resizableHandleClassName, props.class)}
      {...rest}
    >
      <Show when={props.withHandle}>
        <div class={resizableHandleGripClassName} />
      </Show>
    </SplitterPrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
