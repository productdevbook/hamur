export function perDocument<T extends object>(create: () => T) {
  const values = new WeakMap<Document, T>()
  return (doc: Document) => {
    let value = values.get(doc)
    if (!value) {
      value = create()
      values.set(doc, value)
    }
    return value
  }
}

export function once(release: () => void) {
  let active = true
  return () => {
    if (!active) return
    active = false
    release()
  }
}
