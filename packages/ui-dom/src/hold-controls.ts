import { ownerWindow } from '@hamur/ui-utils/owner'

const CONTROLS =
  'input:not([type="button"],[type="submit"],[type="reset"],[type="image"]),select,textarea'

const isControl = (element: Element) =>
  element.matches(CONTROLS) ||
  Boolean((element.constructor as { formAssociated?: boolean }).formAssociated)

/**
 * Disables the form controls inside `element`, also those added later, so a form neither
 * submits nor validates them. Buttons stay as they are: a disabled default button would stop Enter
 * from submitting the form. A control the app disables or enables meanwhile keeps the app's choice.
 * Returns the release, which enables again what it disabled unless `restore` is `false`.
 */
export function holdControls(element: Element): (restore?: boolean) => void {
  const held = new Set<Element>()
  const hold = (control: Element) => {
    held.add(control)
    control.setAttribute('disabled', '')
  }
  const holdAll = (root: Element) => {
    for (const each of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (isControl(each) && !each.hasAttribute('disabled')) hold(each)
    }
  }
  const read = (records: MutationRecord[]) => {
    const written = records.filter((record) => record.type === 'attributes')
    for (const control of new Set(written.map((record) => record.target as Element))) {
      if (!isControl(control)) continue
      if (control.hasAttribute('disabled')) held.delete(control)
      else hold(control)
    }
    for (const node of records.flatMap((record) => Array.from(record.addedNodes))) {
      if (node.nodeType === 1 && element.contains(node)) holdAll(node as Element)
    }
    observer.takeRecords()
  }
  const observer = new (ownerWindow(element) as Window & typeof globalThis).MutationObserver(read)
  holdAll(element)
  observer.observe(element, { subtree: true, childList: true, attributeFilter: ['disabled'] })
  return (restore = true) => {
    for (const record of observer.takeRecords()) held.delete(record.target as Element)
    observer.disconnect()
    if (restore) for (const control of held) control.removeAttribute('disabled')
    held.clear()
  }
}
