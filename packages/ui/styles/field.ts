import { cva } from 'class-variance-authority'

// shadcn base-vega `field` (packages/ui/test/fixtures/shadcn/field.json, fetched 2026-11-05). base-vega's
// field is plain elements with `data-invalid="true"` and `data-disabled="true"` set by the app;
// ours is Base UI's Field and Fieldset, which set those attributes without a value, so
// `data-[invalid=true]:` and `group-data-[disabled=true]/field:` are written `data-invalid:` and
// `group-data-disabled/field:` (they match both). `group-has-data-horizontal/field:` (a variant of
// `shadcn/tailwind.css`) is written `group-has-data-[orientation=horizontal]/field:`.

export const fieldSetClassName =
  'flex flex-col gap-6 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3'

export const fieldLegendClassName =
  'mb-3 font-medium data-[variant=label]:text-sm data-[variant=legend]:text-base'

export const fieldGroupClassName =
  'group/field-group @container/field-group flex w-full flex-col gap-7 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4'

export const fieldVariants = cva('group/field flex w-full gap-3 data-invalid:text-destructive', {
  variants: {
    orientation: {
      vertical: 'flex-col *:w-full [&>.sr-only]:w-auto',
      horizontal:
        'flex-row items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
      responsive:
        'flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
    },
  },
  defaultVariants: {
    orientation: 'vertical',
  },
})

export const fieldContentClassName = 'group/field-content flex flex-1 flex-col gap-1 leading-snug'

export const fieldLabelClassName =
  'group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-disabled/field:opacity-50 has-data-checked:border-primary/30 has-data-checked:bg-primary/5 has-[>[data-slot=field]]:rounded-md has-[>[data-slot=field]]:border has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled]]:hover:bg-muted/50 has-[>[data-slot=field]]:has-[:focus-visible]:border-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-3 has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring/50 *:data-[slot=field]:p-3 dark:has-data-checked:border-primary/20 dark:has-data-checked:bg-primary/10 has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col'

export const fieldTitleClassName =
  'flex w-fit items-center gap-2 text-sm font-medium group-data-disabled/field:opacity-50'

export const fieldDescriptionClassName =
  'text-left text-sm leading-normal font-normal text-muted-foreground group-has-data-[orientation=horizontal]/field:text-balance [[data-variant=legend]+&]:-mt-1.5 last:mt-0 nth-last-2:-mt-1 [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary'

export const fieldSeparatorClassName =
  'relative -my-2 h-5 text-sm group-data-[variant=outline]/field-group:-mb-2'

/** The line of the separator, a `Separator`. */
export const fieldSeparatorLineClassName = 'absolute inset-0 top-1/2'

export const fieldSeparatorContentClassName =
  'relative mx-auto block w-fit bg-background px-2 text-muted-foreground'

export const fieldErrorClassName = 'text-sm font-normal text-destructive'

export const fieldItemClassName = 'flex items-start gap-2'
