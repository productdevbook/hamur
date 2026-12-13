import { SIDEBAR_DEFAULTS, resolveSidebarLength } from '@hamur/ui-core'
import type { SidebarCollapsedTo, SidebarLength, SidebarStorage } from '@hamur/ui-core'

export interface SidebarPrehydrationOptions {
  storageKey?: string | undefined
  storage?: SidebarStorage | undefined
  open?: boolean | undefined
  width?: number | undefined
  collapsedTo?: SidebarCollapsedTo | undefined
  minWidth?: SidebarLength | undefined
  maxWidth?: SidebarLength | undefined
}

const px = (length: SidebarLength | undefined, fallback: SidebarLength) => {
  const value = resolveSidebarLength(length ?? fallback, null, Number.NaN)
  return Number.isNaN(value) ? null : value
}

/**
 * The inline script a Root with `storage="local"` renders as its last child in server HTML
 * (5.7 of `log/sidebar-research.md`): it reads the stored state and writes the Root's, the
 * Panel's, the ResizeHandle's and the Trigger's attributes and `--sidebar-width` before the
 * first paint, as the client stage writes them after hydration. It finds the parts by their
 * `data-slot`, or in a web page by their element names (`<hamur-sidebar-panel>`), the Trigger's
 * attributes on the element it wraps. `null` without a local storage key, and while `open` or
 * `width` is controlled: a cookie reaches the server, which passes it as `defaultOpen`,
 * `collapsedTo` and `defaultWidth`.
 */
export function getSidebarPrehydrationScript(options: SidebarPrehydrationOptions): string | null {
  const key = options.storageKey
  if (!key || (options.storage ?? SIDEBAR_DEFAULTS.storage) !== 'local') return null
  if (options.open !== undefined || options.width !== undefined) return null
  const args = [
    JSON.stringify(key).replace(/</g, '\\u003c'),
    JSON.stringify(options.collapsedTo ?? SIDEBAR_DEFAULTS.collapsedTo),
    JSON.stringify(px(options.minWidth, SIDEBAR_DEFAULTS.minWidth)),
    JSON.stringify(px(options.maxWidth, SIDEBAR_DEFAULTS.maxWidth)),
  ].join(',')
  return `!function(k,c,n,x){var s=document.currentScript,r=s&&s.parentElement,v;if(!r)return;try{v=JSON.parse(localStorage.getItem(k))}catch(e){return}if(!v||typeof v!=="object")return;var R=r.localName,W=r.getAttribute("data-slot")!=="sidebar",S=W?R:"[data-slot=sidebar]",N=function(e){if(!W)return e.getAttribute("data-slot");var l=e.localName;return l===R?"sidebar":l.indexOf(R+"-")===0?"sidebar-"+l.slice(R.length+1):null},w=v.width;if(typeof w==="number"&&isFinite(w)&&w>0){if(n!=null)w=Math.max(n,w);if(x!=null)w=Math.min(x,w);r.style.setProperty("--sidebar-width",Math.round(w)+"px")}if(v.collapsedTo==="rail"||v.collapsedTo==="hidden")c=v.collapsedTo;var o=v.open;if(typeof o!=="boolean")o=!r.hasAttribute("data-closed");var h=!o&&c==="hidden";[r].concat([].slice.call(r.querySelectorAll(W?"*":"[data-slot]"))).forEach(function(e){var t=N(e);if(!t||e!==r&&(t==="sidebar"||e.parentElement.closest(S)!==r))return;if(t==="sidebar"||t==="sidebar-panel"||t==="sidebar-resize-handle"){e.toggleAttribute("data-open",o);e.toggleAttribute("data-closed",!o);if(o)e.removeAttribute("data-collapsed");else e.setAttribute("data-collapsed",c)}if(t==="sidebar-panel")e.toggleAttribute("inert",h);if(t==="sidebar-resize-handle"){e.toggleAttribute("hidden",h);if(h)e.removeAttribute("tabindex");else e.setAttribute("tabindex","0")}if(t==="sidebar-trigger"){if(W)e=e.firstElementChild||e;e.setAttribute("aria-expanded",String(o));e.toggleAttribute("data-panel-open",o)}})}(${args});`
}
