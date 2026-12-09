// No shadcn item: hamur's Floating Panel, with its component ID as slug
// (docs/design/log/floating-panel.md, decision 60). The Popup is Dialog's surface placed by the
// panel's own inline geometry; it stacks on `--panel-index`, as the panel sets no `z-index`.

export const floatingPanelPopupClassName =
  'z-[calc(50_+_var(--panel-index,0))] flex w-88 flex-col overflow-hidden rounded-xl bg-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none duration-100 focus-visible:ring-3 focus-visible:ring-ring/50 data-topmost:shadow-lg data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none'

export const floatingPanelDragHandleClassName =
  'flex h-10 shrink-0 cursor-grab items-center gap-1 ps-3 pe-2 data-disabled:cursor-default data-dragging:cursor-grabbing'

export const floatingPanelTitleClassName = 'min-w-0 flex-1 truncate leading-none font-medium'

export const floatingPanelDescriptionClassName = 'text-sm text-muted-foreground'

export const floatingPanelBodyClassName = 'min-h-0 flex-1 overflow-auto border-t p-4'

/** Maximize, Minimize and Close over `buttonVariants`' ghost `icon-xs`, 24 by 24 CSS pixels. */
export const floatingPanelButtonClassName = 'data-pressed:bg-muted data-pressed:text-foreground'

/** Maximize's square while not pressed, and the two squares that restore while pressed. */
export const floatingPanelMaximizeClassName = 'group/floating-panel-maximize'

export const floatingPanelMaximizeIconClassName =
  'group-data-pressed/floating-panel-maximize:hidden'

export const floatingPanelRestoreIconClassName =
  'hidden group-data-pressed/floating-panel-maximize:block'

/** The visually hidden name of Close, which has no default name of its own. */
export const floatingPanelCloseLabelClassName = 'sr-only'

/** An 8px edge or a 16px corner inside the Popup, hidden in the stages it cannot resize. */
export const floatingPanelResizeHandleClassName =
  'group/floating-panel-resize-handle absolute z-10 data-disabled:hidden data-[position=bottom]:inset-x-4 data-[position=bottom]:bottom-0 data-[position=bottom]:h-2 data-[position=bottom]:cursor-ns-resize data-[position=bottom-left]:bottom-0 data-[position=bottom-left]:left-0 data-[position=bottom-left]:size-4 data-[position=bottom-left]:cursor-nesw-resize data-[position=bottom-right]:right-0 data-[position=bottom-right]:bottom-0 data-[position=bottom-right]:size-4 data-[position=bottom-right]:cursor-nwse-resize data-[position=left]:inset-y-4 data-[position=left]:left-0 data-[position=left]:w-2 data-[position=left]:cursor-ew-resize data-[position=right]:inset-y-4 data-[position=right]:right-0 data-[position=right]:w-2 data-[position=right]:cursor-ew-resize data-[position=top]:inset-x-4 data-[position=top]:top-0 data-[position=top]:h-2 data-[position=top]:cursor-ns-resize data-[position=top-left]:top-0 data-[position=top-left]:left-0 data-[position=top-left]:size-4 data-[position=top-left]:cursor-nwse-resize data-[position=top-right]:top-0 data-[position=top-right]:right-0 data-[position=top-right]:size-4 data-[position=top-right]:cursor-nesw-resize'

/** The grip drawn in the bottom-right corner only. */
export const floatingPanelResizeHandleGripClassName =
  'pointer-events-none absolute right-0.5 bottom-0.5 hidden size-3 text-muted-foreground group-data-[position=bottom-right]/floating-panel-resize-handle:block'
