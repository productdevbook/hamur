import { ownerWindow } from '@hamur/ui-utils/owner'
import { contains } from '@hamur/ui-utils/shadowDom'
import { isEditableTarget } from './editable-target'
import { getItemControls } from './item-controls'

/**
 * The cells of a grid of table rows, shared by Data Table and Treegrid: a row's cells, a cell's
 * controls and its focus target (Data Table decision 30), the keys pressed on a control inside a
 * cell, and the text-selection guard of a press.
 */

/** Inputs that take no arrow keys or text, so the cell's keys work from them. */
export const NON_EDITABLE_INPUT_TYPES = [
  'checkbox',
  'button',
  'submit',
  'reset',
  'image',
  'file',
  'color',
]

const CELL_ROLES = new Set(['columnheader', 'rowheader', 'cell', 'gridcell'])

export function isCellElement(element: Element) {
  return CELL_ROLES.has(element.getAttribute('role') ?? '')
}

/** The cells of a row: its cell children in document order. */
export function getRowCells(row: Element): HTMLElement[] {
  return Array.from(row.children).filter(isCellElement) as HTMLElement[]
}

/** Whether a key on `target` inside `cell` is the control's own (a text field, a select). */
export function isEditableCellTarget(target: EventTarget | null, cell: HTMLElement) {
  return isEditableTarget(target, cell, { allowInputTypes: NON_EDITABLE_INPUT_TYPES })
}

/** A cell's controls: its tabbable descendants, minus those `exclude` says (a nested grid's). */
export function getCellControls(cell: HTMLElement, exclude: (element: HTMLElement) => boolean) {
  return getItemControls(cell, exclude)
}

/**
 * The focus target of a cell: its only control when it has exactly one and it is not editable,
 * else the cell. A disabled row's cells are always their own targets.
 */
export function getCellTarget(
  cell: HTMLElement,
  controls: readonly HTMLElement[],
  rowDisabled: boolean,
): HTMLElement {
  if (!rowDisabled && controls.length === 1 && !isEditableCellTarget(controls[0], cell)) {
    return controls[0]
  }
  return cell
}

/**
 * A key on a control inside a cell whose target is the cell: F2 and Escape go back to the cell,
 * Up and Down leave for the same column of the next row, Right and Left move between the cell's
 * controls and Left from the first goes back to the cell. Keys with a modifier, and keys in an
 * editable control, are the control's.
 */
export function handleCellControlKey(
  event: {
    key: string
    shiftKey: boolean
    ctrlKey: boolean
    metaKey: boolean
    altKey: boolean
    preventDefault(): void
  },
  options: {
    cell: HTMLElement
    target: Element
    controls: readonly HTMLElement[]
    direction: 'ltr' | 'rtl'
    focusCell(): void
    moveVertical(down: boolean): void
  },
) {
  const { key } = event
  const { cell, target, controls } = options
  const anyModifier = event.shiftKey || event.ctrlKey || event.metaKey || event.altKey
  if ((key === 'F2' || key === 'Escape') && !anyModifier) {
    event.preventDefault()
    options.focusCell()
    return
  }
  if (anyModifier || isEditableCellTarget(target, cell)) {
    return
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault()
    options.moveVertical(key === 'ArrowDown')
    return
  }
  if (key !== 'ArrowRight' && key !== 'ArrowLeft') {
    return
  }
  const forward = (key === 'ArrowRight') !== (options.direction === 'rtl')
  const index = controls.findIndex((control) => contains(control, target))
  if (forward) {
    if (index !== -1 && index + 1 < controls.length) {
      event.preventDefault()
      controls[index + 1].focus()
    }
    return
  }
  event.preventDefault()
  if (index > 0) {
    controls[index - 1].focus()
  } else {
    options.focusCell()
  }
}

/** Whether a press ended with selected text inside `root` (Data Table decision 25). */
export function hasTextSelectionIn(root: HTMLElement | null) {
  if (!root) {
    return false
  }
  const selection = ownerWindow(root).getSelection?.()
  if (!selection || selection.isCollapsed || selection.toString() === '') {
    return false
  }
  const node = selection.anchorNode
  const element = node && node.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null)
  return contains(root, element)
}
