/**
 * A bound File Upload's files, for a component that holds one (Prompt Input reads the files into
 * its message and clears them), without importing File Upload's runtime.
 */
export interface FileUploadLink {
  /** The File Upload's root element. */
  readonly element: Element
  files(): readonly File[]
  /** Whether files are still being checked. */
  pending(): boolean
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

/** Called by a File Upload's root when it binds; returns the unlink. */
export function linkFileUpload(link: FileUploadLink): () => void {
  links.add(link)
  notify()
  return () => {
    if (links.delete(link)) notify()
  }
}

/** The bound File Uploads, in the order they bound. */
export const fileUploadLinks = (): readonly FileUploadLink[] => [...links]

/** Calls `fn` when a File Upload binds or unbinds; returns the stop. */
export function onFileUploadLinks(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
