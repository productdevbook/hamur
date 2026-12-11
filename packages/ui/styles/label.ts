// shadcn base-vega `label` (packages/ui/test/fixtures/shadcn/label.json, fetched 2026-11-05). shadcn's
// `group-data-[disabled=true]:` is written `group-data-disabled:`, which also matches Base UI's
// valueless `data-disabled` (a Field root's), as 10 · Compatibility asks for state styling.

export const labelClassName =
  'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-disabled:pointer-events-none group-data-disabled:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50'
