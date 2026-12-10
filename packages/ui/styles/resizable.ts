// shadcn base-vega `resizable` (packages/ui/test/fixtures/shadcn/resizable.json, fetched 2026-11-08) on our
// Splitter (docs/design/log/splitter-research.md 5.9). The group keys on `data-orientation`, which
// the Splitter Root writes, where base-vega keys on an `aria-orientation` its library no longer
// renders on the group. The handle's line is drawn by the Separator, whose `aria-orientation` is
// the line's, so `aria-[orientation=horizontal]` is a vertical group's, as in base-vega. The hit
// area grows to 24px under a coarse pointer (WCAG 2.5.8); base-vega's is 4px.

export const resizablePanelGroupClassName =
  'flex h-full w-full data-[orientation=vertical]:flex-col'

export const resizableHandleClassName =
  'relative flex w-px items-center justify-center bg-border ring-offset-background after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 pointer-coarse:after:w-6 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:left-0 aria-[orientation=horizontal]:after:h-1 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 aria-[orientation=horizontal]:pointer-coarse:after:h-6 [&[aria-orientation=horizontal]>div]:rotate-90'

export const resizableHandleGripClassName = 'z-10 flex h-6 w-1 shrink-0 rounded-lg bg-border'
