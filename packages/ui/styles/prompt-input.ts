// No shadcn item: hamur's own Prompt Input, a message composer, under its component ID with one
// name per part. The Root is a bordered box that takes the focus ring when the Input has focus,
// like `input-group`; the Input is `textarea-autosize`'s without its box, growing to `maxRows`; the
// Submit is `button`'s round `icon` button, which shows the arrow to send and the square to stop by
// its `data-action`. It is never disabled natively, so `aria-disabled` dims it and it stays in the
// tab order.

export const promptInputClassName =
  'flex w-full flex-wrap items-end gap-2 rounded-xl border border-input bg-transparent p-2 shadow-xs transition-[color,box-shadow] has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-3 has-[textarea:focus-visible]:ring-ring/50 data-disabled:opacity-50 dark:bg-input/30'

export const promptInputInputClassName =
  'min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm'

export const promptInputSubmitClassName =
  'shrink-0 rounded-full aria-disabled:cursor-default aria-disabled:opacity-50'

export const promptInputSendIconClassName = 'in-data-[action=stop]:hidden'

export const promptInputStopIconClassName = 'fill-current in-data-[action=send]:hidden'
