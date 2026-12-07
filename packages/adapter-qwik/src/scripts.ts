const EXECUTED_TYPES = new Set(["", "text/javascript", "module"])
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi

/** Whether a `<script>` with these attributes runs as an inline script: no `src`, and no `type`, `text/javascript` or `module`. */
export function executes(attrs: string): boolean {
  const type = /\btype\s*=\s*"([^"]*)"/i.exec(attrs)?.[1]?.trim().toLowerCase() ?? ""
  return EXECUTED_TYPES.has(type) && !/\bsrc\s*=/i.test(attrs)
}

/** The text of each inline `<script>` the browser runs; `qwik/state`, `qwik/vnode` and the like are data, and an empty one never runs. */
export const executedScripts = (html: string): string[] =>
  [...html.matchAll(SCRIPT)].filter(([, attrs, text]) => executes(attrs!) && text !== "").map(([, , text]) => text!)
