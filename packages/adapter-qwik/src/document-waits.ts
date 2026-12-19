const waits = new WeakMap<object, Set<Promise<void>>>()

/** Notes that the server render of `app` waits on `loading`, the component files of a document, until it settles. */
export function waitForDocument(app: object, loading: Promise<void>): void {
  const pending = waits.get(app) ?? new Set()
  waits.set(app, pending.add(loading))
  const settled = () => void pending.delete(loading)
  loading.then(settled, settled)
}

export const waitingDocuments = (app: object): Promise<void>[] => [...(waits.get(app) ?? [])]
