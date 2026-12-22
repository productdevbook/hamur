import { COLOR_MODE_QUERY, getColorModeSettings } from '@hamur/ui-core'
import type { ColorModeOptions } from '@hamur/ui-core'

/** The text of a classic `<script>` in `<head>` that shows the kept mode before the first paint. */
export function getColorModePrehydrationScript(options?: ColorModeOptions): string {
  const settings = getColorModeSettings(options)
  const args = [
    settings.storageKey,
    settings.storage === 'cookie',
    settings.defaultPreference,
    settings.forcedMode,
    settings.darkClasses,
    settings.themeColor && { light: settings.themeColor.light, dark: settings.themeColor.dark },
  ]
    .map((arg) => JSON.stringify(arg).replace(/</g, '\\u003c'))
    .join(',')
  return `!function(k,c,d,f,D,t){var e=document.documentElement,p=null,a,i,n,m;try{if(k!==null){if(c){a=document.cookie.split(";");for(i=0;i<a.length;i++){n=a[i].indexOf("=");if(n>=0&&a[i].slice(0,n).trim()===k){p=decodeURIComponent(a[i].slice(n+1).trim());break}}}else p=localStorage.getItem(k)}}catch(x){}if(p!=="light"&&p!=="dark"&&p!=="system")p=d;m=f||(p!=="system"?p:window.matchMedia&&matchMedia("${COLOR_MODE_QUERY}").matches?"dark":"light");e.setAttribute("data-color-mode",m);e.setAttribute("data-color-mode-preference",p);for(i=0;i<D.length;i++)e.classList.toggle(D[i],m==="dark");e.style.colorScheme=m;if(t){a=document.querySelectorAll('meta[name="theme-color"]');if(!a.length){n=document.createElement("meta");n.name="theme-color";document.head.appendChild(n);a=[n]}for(i=0;i<a.length;i++)a[i].content=t[m]}}(${args});`
}
