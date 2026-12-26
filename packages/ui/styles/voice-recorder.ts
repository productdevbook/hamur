export const voiceRecorderClassName =
  'flex w-full flex-wrap items-center gap-2 rounded-lg border bg-background p-3 text-sm text-foreground'

export const voiceRecorderTriggerClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50 rounded-full aria-pressed:ring-2 aria-pressed:ring-destructive aria-pressed:[&>[data-icon=record]]:hidden [&:not([aria-pressed=true])>[data-icon=stop]]:hidden'

export const voiceRecorderPauseClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[status=paused]:[&>[data-icon=pause]]:hidden [&:not([data-status=paused])>[data-icon=play]]:hidden'

export const voiceRecorderCancelClassName =
  'motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50'

export const voiceRecorderTimeClassName = 'shrink-0 font-medium tabular-nums'

export const voiceRecorderWaveformClassName =
  'h-8 min-w-8 flex-1 fill-current text-muted-foreground data-[status=recording]:text-foreground'

export const voiceRecorderAudioClassName =
  'h-10 w-full min-w-0 dark:scheme-dark outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const voiceRecorderErrorClassName = 'basis-full border-s-2 border-destructive ps-2 text-sm'

export const voiceRecorderStatusClassName = 'sr-only'
