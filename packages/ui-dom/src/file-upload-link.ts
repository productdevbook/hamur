/**
 * The files of a bound component that has some (a File Upload, a Voice Recorder), for one that holds
 * it (Prompt Input reads the files into its message and clears them), without importing its runtime.
 */
export interface FileUploadLink {
  /** The component's root element. */
  readonly element: Element
  /** The component, when it is not a File Upload: files go back to one of the same kind. */
  readonly kind?: string
  files(): readonly File[]
  /** Whether files are still being checked, or recorded. */
  pending(): boolean
  /** Whether new files are being made, so earlier ones cannot be put back. */
  isTaken?(): boolean
  /** Writes the files, reason `none`. */
  write(files: readonly File[], event?: Event): void
  /** Calls `fn` when the files or the pending state change; returns the stop. */
  watch(fn: () => void): () => void
}

const links = new Set<FileUploadLink>()
const listeners = new Set<() => void>()

const notify = () => {
  for (const listener of listeners) listener()
}

/** Called by the component's root when it binds; returns the unlink. */
export function linkFileUpload(link: FileUploadLink): () => void {
  links.add(link)
  notify()
  return () => {
    if (links.delete(link)) notify()
  }
}

/** The bound sources of files, in the order they bound. */
export const fileUploadLinks = (): readonly FileUploadLink[] => [...links]

/** Calls `fn` when a source of files binds or unbinds; returns the stop. */
export function onFileUploadLinks(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
