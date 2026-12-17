# Treegrid

A table whose first column is a tree: rows that open and close, with a toggle, a checkbox that can cascade, and columns that line up.

## Usage

Put a `TreegridCaption`, a `TreegridHeader` with its `TreegridColumnHeader`s and a `TreegridBody` inside `Treegrid`, and give `Treegrid` the top-level `items` and `getItemChildren`. `TreegridBody` calls its function child for each visible row (Vue: the default slot's `rows`; Svelte: the `children` snippet; Angular: `@for` over the Root's `rows()`, which `#grid="uiTreegrid"` exposes); render a `TreegridRow` with that `row` holding a `TreegridRowHeader` and one `TreegridCell` per other column. The row header holds a `TreegridRowToggle` (pass `keepMounted` so a leaf keeps its place), an optional `TreegridRowCheckbox` and the name; a `TreegridSelectAllCheckbox` in the header selects every row. A `TreegridSortTrigger` in a `TreegridColumnHeader` with a `column` sorts it, and `TreegridEmpty` shows while there are no items. The keys, the selection, the cascade, lazy loading and the announcements come from the headless [Treegrid](/docs/treegrid).

## Examples

| Example | Shows                                                                                           |
| ------- | ----------------------------------------------------------------------------------------------- |
| Default | Project files: Name, Size and Modified columns, folders open, the rows selectable and cascaded. |

## Notes

The table parts take [Table](/ui/components/table)'s look: a bottom border per row, a muted fill for the selected row and for the one that holds the arrow keys, 40 pixel headers. Focus sits on a row and then on its cells, and its outline is drawn inside so the table's edge does not clip it. A row header is indented by one step per level from the `--treegrid-row-level` it writes, and the toggle's chevron turns down under `data-expanded` and mirrors in a right-to-left page. The checkboxes are [Checkbox](/ui/components/checkbox)'s box in 16 pixels with a 24 pixel target, filled with a check or a dash while some descendants are checked, so the state is never told by colour alone; their edge is at least 3:1 against the page. The sort trigger is a ghost [Button](/ui/components/button) with arrows for ascending, descending and unsorted, and the header also carries `aria-sort`. A row that is loading shows a progress cursor and its toggle pulses (not with `prefers-reduced-motion`), and a row whose load failed turns `destructive`. This item takes Base UI's component ID as its slug and one name per part.
