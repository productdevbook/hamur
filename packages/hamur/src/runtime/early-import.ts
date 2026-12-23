/**
 * The inline script of a resumable adapter's document: defines `globalThis[name](specifier, from)` until the client entry's `installPreload`
 * replaces it, for a chunk that runs before the entry (a resumed event handler) and imports another. A specifier the document's import map
 * names is imported directly; one the chunk table `chunks` of the payload script `payload` names by that URL; any other by the URL the
 * chunk graph at `graph` gives, the folder of the chunks, `<file>.js` and `graph`'s query; of a graph in parts, by the part of `from`, the
 * key of the chunk the `import()` is written in, or without one the part `preload.ts` reads.
 * The graph is read with `fetch`, the credentials `crossOrigin` gives a module script and the `integrity` the import map lists for it.
 * A key the graph lacks rejects; a failed read of a file of the graph rejects every waiting call, and the next call reads it again, the entry's
 * part or the one file twice in all. The build writes this function's text, minified, into the document; it reads nothing outside itself.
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
  const parted = path.endsWith("/entry.json")
  const folder = path.replace(parted ? /[^/]+\/[^/]+\/[^/]*$/ : /[^/]*$/, "")
  const reads: Record<
    string,
    { attempts: number; loading?: Promise<{ keys: string[]; files: string[] }> | undefined; failure?: unknown }
  > = {}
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
  const chunks = (url: string): Promise<{ keys: string[]; files: string[] }> => {
    const state = (reads[url] ??= { attempts: 0 })
    if (state.loading) return state.loading
    if (url === graph && state.attempts >= 2) return Promise.reject(state.failure)
    state.attempts++
    const integrity = maps().find((map) => map.integrity?.[url])?.integrity?.[url]
    state.loading = fetch(url, {
      mode: "cors",
      credentials: crossOrigin === "use-credentials" ? "include" : "same-origin",
      ...(integrity ? { integrity } : {}),
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .catch((reason: unknown) => {
        throw new Error(
          `[hamur] The chunk graph ${url} did not load: ${reason instanceof Error ? reason.message : reason}`,
        )
      })
      .catch((error: unknown) => {
        state.loading = undefined
        state.failure = error
        throw error
      })
    return state.loading
  }
  globals[name] = (specifier: string, from?: string): Promise<unknown> => {
    if (maps().some((map) => Object.hasOwn(map.imports ?? {}, specifier))) return import(/* @hamur-ignore */ specifier)
    const url = tableURL(specifier)
    if (typeof url === "string") return import(/* @hamur-ignore */ url)
    const key = specifier.startsWith(prefix) ? specifier.slice(prefix.length) : ""
    const part = from ?? (key.slice(0, Math.max(0, key.lastIndexOf("/"))) || "entry")
    return chunks(parted ? `${path.slice(0, -"entry.json".length)}${part}.json${query}` : graph).then(
      ({ keys, files }) => {
        const at = keys.indexOf(key)
        if (at < 0) throw new Error(`[hamur] The chunk ${specifier} is not in this build's chunk graph`)
        return import(/* @hamur-ignore */ `${folder}${files[at]}.js${query}`)
      },
    )
  }
}
