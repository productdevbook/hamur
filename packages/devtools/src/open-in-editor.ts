/** `<baseURL>_hamur/open-in-editor`. */
export const editorEndpoint = (baseURL: string): string => `${baseURL.replace(/\/+$/, "")}/_hamur/open-in-editor`

/** Asks the dev server to open `file` (relative to `rootDir` or absolute) in the editor; a refused answer is logged as a warning. */
export async function openInEditor(endpoint: string, file: string, line?: number, column?: number): Promise<void> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        file,
        ...(line === undefined ? {} : { line }),
        ...(column === undefined ? {} : { column }),
      }),
    })
    if (!response.ok) console.warn(`[hamur] open-in-editor: ${await response.text()}`)
  } catch {}
}
