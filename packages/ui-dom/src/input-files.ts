import { ownerWindow } from '@hamur/ui-utils/owner'

/**
 * Puts `files` into a real file input through `DataTransfer`, so a native submit carries them;
 * whether it did. A browser without a constructible `DataTransfer` keeps the input's own list.
 */
export function writeInputFiles(input: HTMLInputElement, files: readonly File[]): boolean {
  const View = ownerWindow(input) as Window & typeof globalThis
  if (typeof View.DataTransfer !== 'function') return false
  try {
    const transfer = new View.DataTransfer()
    for (const file of files) transfer.items.add(file)
    input.files = transfer.files
    return true
  } catch {
    return false
  }
}
