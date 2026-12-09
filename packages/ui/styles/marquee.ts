export const marqueeClassName = 'relative flex items-center gap-2'

export const marqueePlayControlClassName =
  'group/marquee-play-control shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

export const marqueePlayControlPauseClassName =
  'hidden group-data-playing/marquee-play-control:block'

export const marqueePlayControlPlayClassName = 'group-data-playing/marquee-play-control:hidden'

export const marqueeViewportClassName =
  'min-w-0 flex-1 gap-6 [mask-image:linear-gradient(to_right,transparent,#000_2rem,#000_calc(100%_-_2rem),transparent)] data-[orientation=vertical]:[mask-image:linear-gradient(to_bottom,transparent,#000_2rem,#000_calc(100%_-_2rem),transparent)]'

export const marqueeContentClassName =
  'flex items-center gap-6 data-[orientation=vertical]:flex-col [&_:focus-visible]:rounded-sm [&_:focus-visible]:ring-3 [&_:focus-visible]:ring-ring/50 [&_:focus-visible]:outline-none'
