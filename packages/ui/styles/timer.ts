export const timerClassName = 'flex w-fit flex-wrap items-center gap-2'

export const timerLabelClassName =
  'basis-full text-sm leading-none font-medium select-none data-disabled:opacity-50'

export const timerValueClassName =
  'basis-full py-1 text-4xl leading-none font-semibold tracking-tight tabular-nums data-disabled:opacity-50 data-overtime:text-destructive'

export const timerSegmentClassName = 'tabular-nums'

export const timerSegmentLabelClassName =
  'ms-1 text-sm font-normal tracking-normal text-muted-foreground'

export const timerSeparatorClassName = 'mx-px'

export const timerTriggerClassName =
  'group/timer-trigger shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

export const timerTriggerPlayClassName =
  'hidden group-data-[action=resume]/timer-trigger:block group-data-[action=start]/timer-trigger:block group-data-[action=toggle]/timer-trigger:group-data-idle/timer-trigger:block group-data-[action=toggle]/timer-trigger:group-data-paused/timer-trigger:block'

export const timerTriggerPauseClassName =
  'hidden group-data-[action=pause]/timer-trigger:block group-data-[action=toggle]/timer-trigger:group-data-running/timer-trigger:block'

export const timerTriggerRestartClassName =
  'hidden group-data-[action=reset]/timer-trigger:block group-data-[action=restart]/timer-trigger:block group-data-[action=toggle]/timer-trigger:group-data-completed/timer-trigger:block'
