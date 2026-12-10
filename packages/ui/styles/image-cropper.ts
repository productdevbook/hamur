export const imageCropperClassName = 'flex w-full flex-col gap-3'

export const imageCropperViewportClassName = 'bg-muted p-3'

export const imageCropperImageClassName = 'select-none'

export const imageCropperAreaClassName =
  'cursor-move border border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6),0_0_0_9999px_rgb(0_0_0/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[shape=circle]:rounded-full'

export const imageCropperHandleClassName =
  'size-2.5 rounded-xs border border-black/60 bg-white before:absolute before:top-1/2 before:left-1/2 before:size-6 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[position=top]:cursor-ns-resize data-[position=bottom]:cursor-ns-resize data-[position=left]:cursor-ew-resize data-[position=right]:cursor-ew-resize data-[position=top-left]:cursor-nwse-resize data-[position=bottom-right]:cursor-nwse-resize data-[position=top-right]:cursor-nesw-resize data-[position=bottom-left]:cursor-nesw-resize'

export const imageCropperGridClassName =
  'opacity-0 transition-opacity data-dragging:opacity-100 data-resizing:opacity-100 bg-[repeating-linear-gradient(to_right,transparent_0,transparent_calc(100%_/_var(--grid-columns)_-_1px),rgb(255_255_255/0.6)_calc(100%_/_var(--grid-columns)_-_1px),rgb(255_255_255/0.6)_calc(100%_/_var(--grid-columns))),repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(100%_/_var(--grid-rows)_-_1px),rgb(255_255_255/0.6)_calc(100%_/_var(--grid-rows)_-_1px),rgb(255_255_255/0.6)_calc(100%_/_var(--grid-rows)))]'
