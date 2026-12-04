import { HAMUR_MARK, SETTINGS_ICON, WINDOW_ICON } from "../icons.ts"
import type { Placement } from "./settings.ts"
import { PANEL_CSS } from "./style.ts"
import { UI } from "./ui.ts"

export interface PanelConfig {
  baseURL: string
  shortcut: string | false
  placement: Placement
}

export const PANEL_CONFIG_ID = "hamur-devtools-config"

const escapeHtml = (text: string): string => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

/** The fixed panel document; with `error` (a failed bundle) the content area shows it and no script runs. */
export function panelDocument(config: PanelConfig, error?: string): string {
  const json = JSON.stringify(config).replace(/</g, "\\u003c")
  const main = error === undefined ? "" : `<pre data-error class="${UI.error}">${escapeHtml(error)}</pre>`
  const script =
    error === undefined
      ? `<script type="module" src="${escapeHtml(`${config.baseURL}_hamur/devtools/panel.js`)}"></script>`
      : ""
  const windowButton =
    error === undefined
      ? `<button type="button" data-window aria-label="Open in its own window" title="Open in its own window" class="inline-flex items-center justify-center size-7 border-0 rounded-md bg-transparent text-side-icon cursor-pointer hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">${WINDOW_ICON}</button>`
      : ""
  const shortcut =
    config.shortcut === false
      ? ""
      : `<span class="flex-1"></span><kbd class="inline-flex items-center h-4 px-1 rounded bg-active font-sans font-medium text-2xs text-fg-4 leading-none">${escapeHtml(config.shortcut)}</kbd>`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hamur devtools</title>
<style>${PANEL_CSS}</style>
</head>
<body class="flex bg-app text-fg text-sm">
<aside class="flex-none flex flex-col w-56 min-h-0">
<div data-drag class="flex-none flex items-center gap-2 h-12 px-3.5"><span class="inline-flex items-center justify-center size-5 rounded-md bg-accent text-app">${HAMUR_MARK}</span><span class="flex-1 font-medium text-sm">Hamur</span>${windowButton}</div>
<nav data-tabs aria-label="Devtools tabs" class="flex-1 min-h-0 overflow-auto flex flex-col px-2 pb-2"></nav>
<footer class="flex-none flex items-center gap-0.5 h-10 px-2.5 border-t border-line"><button type="button" data-settings aria-label="Settings" title="Settings" class="inline-flex items-center justify-center size-7 border-0 rounded-md bg-transparent text-side-icon cursor-pointer hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">${SETTINGS_ICON}</button>${shortcut}</footer>
</aside>
<main data-content class="flex-1 min-w-0 my-2 mr-2 flex flex-col rounded-lg bg-panel ring-1 ring-line overflow-hidden">${main}</main>
<script type="application/json" id="${PANEL_CONFIG_ID}">${json}</script>
${script}
</body>
</html>
`
}

export const PANEL_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "content-security-policy": "frame-ancestors 'self'",
  "x-frame-options": "SAMEORIGIN",
  "referrer-policy": "no-referrer",
}
