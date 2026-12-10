// shadcn `form` (packages/ui/test/fixtures/shadcn/form.json, new-york-v4, fetched 2026-11-06): base-vega's
// `form` item has no files, as shadcn's Base UI styles build forms from Field alone. The parts are
// Base UI's Form and Field, not a form library; Base UI's Field writes `data-invalid` where
// shadcn's label reads `data-[error=true]` (10 · As built, BN-324).

export const formItemClassName = 'grid gap-2'

export const formLabelClassName = 'data-invalid:text-destructive'

export const formDescriptionClassName = 'text-sm text-muted-foreground'

export const formMessageClassName = 'text-sm text-destructive'
