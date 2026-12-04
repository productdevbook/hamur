import { PANEL_CONFIG_ID, type PanelConfig } from "./panel/document.ts"
import { editorEndpoint, openInEditor } from "./open-in-editor.ts"

let endpoint: string | undefined

function openInEditorEndpoint(): string {
  if (endpoint === undefined) {
    const { baseURL } = JSON.parse(
      document.getElementById(PANEL_CONFIG_ID)?.textContent ?? "{}",
    ) as Partial<PanelConfig>
    endpoint = editorEndpoint(baseURL ?? "/")
  }
  return endpoint
}

/** Source links: `file` (relative to `rootDir` or absolute) as a link that opens it in the editor. */
export function sourceLink(file: string, line?: number, column?: number): HTMLAnchorElement {
  const link = document.createElement("a")
  link.href = "#"
  link.className = "text-inherit no-underline hover:text-fg hover:underline"
  link.textContent = line === undefined ? file : `${file}:${line}`
  link.dataset.file = file
  link.addEventListener("click", (event) => {
    event.preventDefault()
    event.stopPropagation()
    void openInEditor(openInEditorEndpoint(), file, line, column)
  })
  return link
}
