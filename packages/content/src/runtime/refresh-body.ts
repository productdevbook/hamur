const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** The body of `POST /_hamur/content/refresh`: empty, or `{ collections?: string[] }`. */
export function parseRefreshBody(text: string): { collections?: string[] } {
  if (text.trim() === "") return {}
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new TypeError("POST /_hamur/content/refresh: the body must be JSON { collections?: string[] }")
  }
  const collections = isObject(body) ? body.collections : undefined
  if (
    !isObject(body) ||
    (collections !== undefined &&
      !(Array.isArray(collections) && collections.every((name) => typeof name === "string")))
  ) {
    throw new TypeError("POST /_hamur/content/refresh: the body must be JSON { collections?: string[] }")
  }
  return collections === undefined ? {} : { collections: collections as string[] }
}
