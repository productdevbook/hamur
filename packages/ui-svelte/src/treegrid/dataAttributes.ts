export const TreegridRootDataAttributes = {
  selectable: 'data-selectable',
  multiple: 'data-multiple',
  disabled: 'data-disabled',
  empty: 'data-empty',
  sorted: 'data-sorted',
} as const

export const TreegridRowDataAttributes = {
  expanded: 'data-expanded',
  leaf: 'data-leaf',
  level: 'data-level',
  selected: 'data-selected',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
  loading: 'data-loading',
  loadError: 'data-load-error',
} as const

export const TreegridColumnHeaderDataAttributes = {
  sortable: 'data-sortable',
  sortDirection: 'data-sort-direction',
  highlighted: 'data-highlighted',
} as const

export const TreegridCellDataAttributes = {
  selected: 'data-selected',
  disabled: 'data-disabled',
  highlighted: 'data-highlighted',
} as const
