/**
 * The inline script of a resumable adapter's document: defines `globalThis[name](specifier)` until the client entry's `installPreload`
 * replaces it, for a chunk that runs before the entry (a resumed event handler) and imports another. A specifier the document's import map
 * names is imported directly; any other by the URL the chunk graph at `graph` gives, `graph`'s folder, `<file>.js` and `graph`'s query.
 * A key the graph lacks rejects; a failed import of the graph rejects every waiting call, and the next call imports it again, twice in
 * all. The build writes this function's text, minified, into the document; it reads nothing outside itself.
 */
export function earlyImport(name: string, graph: string, prefix: string): void {
  const globals = globalThis as unknown as Record<string, unknown>
  if (globals[name]) return
  const mark = graph.indexOf("?")
  const query = mark < 0 ? "" : graph.slice(mark)
  const path = mark < 0 ? graph : graph.slice(0, mark)
  const folder = path.slice(0, path.lastIndexOf("/") + 1)
  let loading: Promise<{ keys: string[]; files: string[] }> | undefined
  let attempts = 0
  let failure: unknown
  const mapped = (specifier: string): boolean =>
    Array.from(document.querySelectorAll('script[type="importmap"]')).some((script) => {
      try {
        return Object.hasOwn((JSON.parse(script.textContent ?? "{}") as { imports?: object }).imports ?? {}, specifier)
      } catch {
        return false
      }
    })
  const chunks = (): Promise<{ keys: string[]; files: string[] }> => {
    if (loading) return loading
    if (attempts >= 2) return Promise.reject(failure)
    attempts++
    loading = import(/* @hamur-ignore */ graph).then(
      (module: { default: { keys: string[]; files: string[] } }) => module.default,
      (error: unknown) => {
        loading = undefined
        failure = error
        throw error
      },
    )
    return loading
  }
  globals[name] = (specifier: string): Promise<unknown> =>
    mapped(specifier)
      ? import(/* @hamur-ignore */ specifier)
      : chunks().then(({ keys, files }) => {
          const at = specifier.startsWith(prefix) ? keys.indexOf(specifier.slice(prefix.length)) : -1
          if (at < 0) throw new Error(`[hamur] The chunk ${specifier} is not in this build's chunk graph`)
          return import(/* @hamur-ignore */ `${folder}${files[at]}.js${query}`)
        })
}
