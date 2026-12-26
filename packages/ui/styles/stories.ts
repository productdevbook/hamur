export const storiesClassName =
  'relative isolate flex aspect-3/4 w-72 max-w-full flex-wrap content-start justify-end gap-2 overflow-clip rounded-xl bg-black p-3 text-white select-none'

export const storiesProgressClassName = 'z-10 flex w-full gap-1 rounded-full bg-black/80 p-1'

export const storiesProgressSegmentClassName =
  'h-1 flex-1 overflow-hidden rounded-full bg-white/30 after:block after:h-full after:w-[calc(var(--stories-progress,0)*100%)] after:bg-white data-complete:after:w-full'

export const storiesAutoplayControlClassName =
  'z-10 rounded-full bg-black/80 text-white hover:bg-black dark:hover:bg-black hover:text-white focus-visible:ring-white motion-reduce:transition-none data-playing:[&>[data-icon=play]]:hidden not-data-playing:[&>[data-icon=pause]]:hidden'

export const storiesMuteButtonClassName =
  'z-10 rounded-full bg-black/80 text-white hover:bg-black dark:hover:bg-black hover:text-white focus-visible:ring-white motion-reduce:transition-none data-muted:[&>[data-icon=volume]]:hidden not-data-muted:[&>[data-icon=muted]]:hidden'

export const storiesViewportClassName = 'absolute inset-0'

export const storiesItemClassName = 'flex size-full flex-col justify-end gap-1 p-5 text-sm'

export const storiesPreviousClassName =
  'z-10 rounded-full bg-black/80 text-white hover:bg-black dark:hover:bg-black hover:text-white focus-visible:ring-white motion-reduce:transition-none absolute start-3 inset-y-0 my-auto rtl:[&_svg]:rotate-180'

export const storiesNextClassName =
  'z-10 rounded-full bg-black/80 text-white hover:bg-black dark:hover:bg-black hover:text-white focus-visible:ring-white motion-reduce:transition-none absolute end-3 inset-y-0 my-auto rtl:[&_svg]:rotate-180'
