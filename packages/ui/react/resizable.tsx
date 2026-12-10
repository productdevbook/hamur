'use client'

import { Splitter as SplitterPrimitive } from '@hamur/ui-react/splitter'
import {
  resizableHandleClassName,
  resizableHandleGripClassName,
  resizablePanelGroupClassName,
} from '../styles/resizable.ts'
import { cn } from '../styles/utils.ts'

function ResizablePanelGroup({ className, ...props }: SplitterPrimitive.Root.Props) {
  return (
    <SplitterPrimitive.Root
      data-slot="resizable-panel-group"
      className={cn(resizablePanelGroupClassName, className)}
      {...props}
    />
  )
}

function ResizablePanel({ ...props }: SplitterPrimitive.Panel.Props) {
  return <SplitterPrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle({
  withHandle,
  className,
  ...props
}: SplitterPrimitive.Separator.Props & {
  withHandle?: boolean
}) {
  return (
    <SplitterPrimitive.Separator
      data-slot="resizable-handle"
      className={cn(resizableHandleClassName, className)}
      {...props}
    >
      {withHandle && <div className={resizableHandleGripClassName} />}
    </SplitterPrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
