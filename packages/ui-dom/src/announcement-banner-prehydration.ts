import { ANNOUNCEMENT_BANNER_DEFAULTS, getAnnouncementBannerQueue } from '@hamur/ui-core'
import type { AnnouncementBannerItem, AnnouncementBannerStorage } from '@hamur/ui-core'

export interface AnnouncementBannerPrehydrationOptions {
  items: readonly AnnouncementBannerItem[]
  dismissed?: readonly string[] | undefined
  storageKey?: string | null | undefined
  storage?: AnnouncementBannerStorage | undefined
}

/**
 * The inline script a Root with `storage="local"` renders as its last child in server HTML: it reads
 * the dismissed ids and writes `hidden` on the Items and the Region before the first paint. It finds
 * them by their `data-slot`, or in a web page by their element names. `null` without a storage key,
 * with a cookie (the server reads that one and passes `defaultDismissed`) and while `dismissed` is
 * controlled.
 */
export function getAnnouncementBannerPrehydrationScript(
  options: AnnouncementBannerPrehydrationOptions,
): string | null {
  const { items, storageKey, storage } = options
  const key = storageKey === undefined ? ANNOUNCEMENT_BANNER_DEFAULTS.storageKey : storageKey
  if (!key || (storage ?? ANNOUNCEMENT_BANNER_DEFAULTS.storage) !== 'local') return null
  if (options.dismissed !== undefined) return null
  const queue = getAnnouncementBannerQueue(items).map((item) => [
    item.value,
    item.dismissible === false ? 0 : 1,
  ])
  const args = [key, queue].map((arg) => JSON.stringify(arg).replace(/</g, '\\u003c')).join(',')
  return `!function(k,q){var s=document.currentScript,r=s&&s.parentElement,c=null,d,i,e,n,v,w,a;if(!r)return;try{d=JSON.parse(localStorage.getItem(k))}catch(x){return}if(!Array.isArray(d))return;for(i=0;i<q.length;i++)if(!q[i][1]||d.indexOf(q[i][0])<0){c=q[i][0];break}w=r.getAttribute("data-slot")!=="announcement-banner";a=w?r.localName:"announcement-banner";e=r.querySelectorAll("*");for(i=0;i<e.length;i++){n=w?e[i].localName:e[i].getAttribute("data-slot");if(n===a+"-region")e[i].toggleAttribute("hidden",c===null);if(n===a+"-item"){v=e[i].getAttribute("data-value");e[i].toggleAttribute("hidden",(v===null?e[i].getAttribute("value"):v)!==c)}}}(${args});`
}
