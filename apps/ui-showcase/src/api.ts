type YuvaQueue = unknown[][]

/** Sends a Yuva Analytics event. Queued until the deferred script in index.html has loaded. */
export function track(name: string, props?: Record<string, string>) {
  const w = window as unknown as { yuvaq?: YuvaQueue }
  ;(w.yuvaq = w.yuvaq || []).push(['track', name, props ? { props } : {}])
}

/** JSON calls to the API (`../ui-examples/server`). A failed call throws the server's message. */
export async function api<T = unknown>(path: string, method = 'GET', data?: unknown): Promise<T> {
  let response: Response
  try {
    const init: RequestInit = { method, credentials: 'same-origin' }
    if (data !== undefined) {
      init.headers = { 'content-type': 'application/json' }
      init.body = JSON.stringify(data)
    }
    response = await fetch(path, init)
  } catch {
    throw new Error('The server could not be reached. Check your connection and try again.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error ?? 'Something went wrong. Try again.')
  return result as T
}
