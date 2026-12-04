import pkg from "../../package.json" with { type: "json" }
import { escapeHtml } from "../shared/escape.ts"
import { RELOAD_ENDPOINT } from "./virtual.ts"

export interface WelcomeOptions {
  nonce: string
  pageFile: string
}

const STYLE =
  "body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem;color:#1a1a1a}code{background:#f0f0f0;padding:.1rem .35rem;border-radius:4px}li{margin:.6rem 0}a{color:#0b5fff}@media(prefers-color-scheme:dark){body{background:#111;color:#eee}code{background:#222}a{color:#7aa7ff}}"

/** The reload socket of the dev server; the page reloads when a different stamp arrives, which is the rescan after the first page is added. */
const RELOAD =
  "(()=>{let first;const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+" +
  JSON.stringify(RELOAD_ENDPOINT + "?stamp=welcome") +
  ");ws.onmessage=(event)=>{try{const message=JSON.parse(event.data);if(message.type!=='reload')return;if(message.stamp===undefined||(first!==undefined&&message.stamp!==first))location.reload();else first=message.stamp}catch{}}})()"

/** Core HTML for `hamur dev` on an app with no page; every written value is escaped. */
export function welcomePage({ nonce, pageFile }: WelcomeOptions): string {
  const attr = ' nonce="' + escapeHtml(nonce) + '"'
  const docs = escapeHtml(pkg.hamur.docsURL)
  const code = (text: string) => "<code>" + escapeHtml(text) + "</code>"
  return (
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    "<title>Welcome to Hamur</title>\n<style" +
    attr +
    ">" +
    STYLE +
    "</style>\n</head>\n<body>\n" +
    "<h1>Welcome to Hamur</h1>\n<p>This app has no page yet, so there is nothing to show here. Next steps:</p>\n<ul>\n" +
    "<li>Add a page: run " +
    code("hamur add page index") +
    " to write " +
    code(pageFile) +
    ".</li>\n" +
    "<li>Add a server route: run " +
    code("hamur add handler hello --route /api/hello") +
    ".</li>\n" +
    '<li>Read the docs at <a href="' +
    docs +
    '">' +
    docs +
    "</a>.</li>\n</ul>\n" +
    "<script" +
    attr +
    ">" +
    RELOAD +
    "</script>\n</body>\n</html>\n"
  )
}
