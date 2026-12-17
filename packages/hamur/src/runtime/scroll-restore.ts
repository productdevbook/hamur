import { cspHash } from "../shared/csp.ts"
import { escapeHtml, jsonForScript } from "../shared/escape.ts"
import { DEFAULT_APP_ID, EARLY_SCROLL, historyField, sessionKey } from "../shared/app-id.ts"
import { spaLoaderId } from "../shared/spa-loader.ts"

const hashes = new Map<string, Promise<string>>()

/** The CSP hash of `text`, made once per text. */
export function scrollRestoreHash(text: string): Promise<string> {
  let hash = hashes.get(text)
  if (!hash) hashes.set(text, (hash = cspHash(text)))
  return hash
}

/** The `<script>` of `text` with the request's `nonce`. */
export const scrollRestoreScript = (text: string, nonce?: string): string =>
  `<script${nonce ? ` nonce="${escapeHtml(nonce)}"` : ""}>${text}</script>`

/**
 * The inline script of a server-rendered document: on a reload or a back/forward load it scrolls to the position the tab
 * saved for the entry (its history key, or the pathname under `scrollKey: "path"`), before the first frame WebKit paints
 * and before the entry is fetched; it sets `history.scrollRestoration` to `"manual"` first, since WebKit otherwise resets the
 * window to its own saved position when the parser ends. It leaves `{ x, y, reached, at }` in `EARLY_SCROLL` and never throws. The text is
 * written minified; it holds only `rootId`, which a config sets, so a hash document lists one hash per root id.
 */
export function scrollRestoreText(rootId: string): string {
  return (
    "((r,k,s,l,n)=>{try{" +
    'const t=performance.getEntriesByType("navigation")[0]?.type;' +
    'if(t!=="reload"&&t!=="back_forward")return;' +
    "if(!document.getElementById(r)?.hasChildNodes()||document.getElementById(l))return;" +
    "const b=history.state?.[k];" +
    "if(b===undefined&&location.hash)return;" +
    "let f;" +
    'for(const q of JSON.parse(sessionStorage.getItem(s)||"[]"))' +
    "if(q&&(q[0]===b||q[0]===location.pathname)&&q[1]&&Number.isFinite(q[1].x)&&Number.isFinite(q[1].y))f=q[1];" +
    "if(!f)return;" +
    'history.scrollRestoration="manual";' +
    'scrollTo({left:f.x,top:f.y,behavior:"instant"});' +
    "window[n]={x:f.x,y:f.y,reached:Math.abs(scrollX-f.x)<1&&Math.abs(scrollY-f.y)<1,at:{x:scrollX,y:scrollY}}" +
    "}catch{}})(" +
    [
      rootId,
      historyField("Key", DEFAULT_APP_ID),
      sessionKey("scroll", DEFAULT_APP_ID),
      spaLoaderId(DEFAULT_APP_ID),
      EARLY_SCROLL,
    ]
      .map((value) => jsonForScript(value))
      .join(",") +
    ")"
  )
}
