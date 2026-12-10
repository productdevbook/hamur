// Base UI's Checkbox Group has no shadcn counterpart, so it takes Base UI's ID as its slug (BN-331,
// question 10). Its classes are base-vega `radio-group`'s root (packages/ui/test/fixtures/shadcn/
// radio-group.json): the same stack of controls, which base-vega's `field-set` already spaces
// with `has-[>[data-slot=checkbox-group]]:gap-3`.

export const checkboxGroupClassName = 'grid w-full gap-3'
