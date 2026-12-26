export const inlineCompletionClassName = 'relative flex w-full flex-col gap-2 text-foreground'

export const inlineCompletionInputClassName =
  'min-h-16 w-full resize-none rounded-md border border-input bg-background px-2.5 py-2 text-base shadow-xs placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export const inlineCompletionGhostClassName =
  'pointer-events-none text-muted-foreground forced-colors:text-[GrayText]'

export const inlineCompletionAcceptClassName =
  'self-end motion-reduce:transition-none aria-disabled:pointer-events-none aria-disabled:opacity-50'
