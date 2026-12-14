/**
 * The inline script of a resumable adapter's document: defines `globalThis[name](specifier)` until the client entry's `installPreload`
 * replaces it, for a chunk that runs before the entry (a resumed event handler) and imports another. A specifier the document's import map
 * names is imported directly; one the chunk table `chunks` of the payload script `payload` names by that URL; any other by the URL the
 * chunk graph at `graph` gives, `graph`'s folder, `<file>.js` and `graph`'s query.
 * The graph is read with `fetch`, the credentials `crossOrigin` gives a module script and the `integrity` the import map lists for it.
 * A key the graph lacks rejects; a failed read of the graph rejects every waiting call, and the next call reads it again, twice in
 * all. The build writes this function's text, minified, into the document; it reads nothing outside itself.
 */
export function earlyImport(
  name: string,
  graph: string,
  prefix: string,
  payload: string,
  crossOrigin?: string | null,
): void {
  const globals = globalThis as unknown as Record<string, unknown>
  if (globals[name]) return
  const mark = graph.indexOf("?")
  const query = mark < 0 ? "" : graph.slice(mark)
  const path = mark < 0 ? graph : graph.slice(0, mark)
  const folder = path.slice(0, path.lastIndexOf("/") + 1)
  let loading: Promise<{ keys: string[]; files: string[] }> | undefined
  let attempts = 0
  let failure: unknown
  let read: string | null | undefined
  let table: Record<string, unknown> = {}
  const tableURL = (specifier: string): unknown => {
    const text = document.getElementById(payload)?.textContent
    if (text !== read) {
      read = text
      try {
        const chunks = (JSON.parse(text ?? "{}") as { chunks?: unknown }).chunks
        table = chunks && typeof chunks === "object" ? (chunks as Record<string, unknown>) : {}
      } catch {
        table = {}
      }
    }
    return Object.hasOwn(table, specifier) ? table[specifier] : undefined
  }
  const maps = (): Array<{ imports?: object; integrity?: Record<string, string> }> =>
    Array.from(document.querySelectorAll('script[type="importmap"]')).flatMap((script) => {
      try {
        return [JSON.parse(script.textContent ?? "{}")]
      } catch {
        return []
      }
    })
  const chunks = (): Promise<{ keys: string[]; files: string[] }> => {
    if (loading) return loading
    if (attempts >= 2) return Promise.reject(failure)
    attempts++
    const integrity = maps().find((map) => map.integrity?.[graph])?.integrity?.[graph]
    loading = fetch(graph, {
      mode: "cors",
      credentials: crossOrigin === "use-credentials" ? "include" : "same-origin",
      ...(integrity ? { integrity } : {}),
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .catch((reason: unknown) => {
        throw new Error(
          `[hamur] The chunk graph ${graph} did not load: ${reason instanceof Error ? reason.message : reason}`,
        )
      })
      .catch((error: unknown) => {
        loading = undefined
        failure = error
        throw error
      })
    return loading
  }
  globals[name] = (specifier: string): Promise<unknown> => {
    if (maps().some((map) => Object.hasOwn(map.imports ?? {}, specifier))) return import(/* @hamur-ignore */ specifier)
    const url = tableURL(specifier)
    if (typeof url === "string") return import(/* @hamur-ignore */ url)
    return chunks().then(({ keys, files }) => {
      const at = specifier.startsWith(prefix) ? keys.indexOf(specifier.slice(prefix.length)) : -1
      if (at < 0) throw new Error(`[hamur] The chunk ${specifier} is not in this build's chunk graph`)
      return import(/* @hamur-ignore */ `${folder}${files[at]}.js${query}`)
    })
  }
}
