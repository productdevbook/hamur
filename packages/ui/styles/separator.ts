// shadcn base-vega `separator` (packages/ui/test/fixtures/shadcn/separator.json, fetched 2026-11-05).
// shadcn's `data-horizontal:` and `data-vertical:` are custom variants of `shadcn/tailwind.css`,
// which the theme does not import (10 · As built, BN-311); they are written as Tailwind's own
// `data-[orientation=horizontal]:` and `data-[orientation=vertical]:`, which match Base UI's
// `data-orientation` with or without that file.

export const separatorClassName =
  'shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch'
