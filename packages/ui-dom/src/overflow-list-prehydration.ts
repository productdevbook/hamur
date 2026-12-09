import type { OverflowListCollapseFrom } from '@hamur/ui-core'

/** Marks an Item in server HTML for the prehydration script; its value is the Item's priority. */
export const OVERFLOW_LIST_ITEM_MARKER = 'data-overflow-list-item'

/** Marks the Indicator in server HTML for the prehydration script; `always` with `alwaysVisible`. */
export const OVERFLOW_LIST_INDICATOR_MARKER = 'data-overflow-list-indicator'

/**
 * The inline script of `OverflowList.Root`'s `renderBeforeHydration` (row 40): rendered as the
 * Root's last child in server HTML, it measures the Root, its marked Items and its Indicator and
 * writes `hidden` and `data-hidden-count` before the first paint. Its own copy of core's
 * `getOverflowListLayout`, as a script that runs alone.
 */
export function getOverflowListPrehydrationScript(options: {
  collapseFrom: OverflowListCollapseFrom
  maxVisibleItems: number | undefined
}) {
  const cap =
    options.maxVisibleItems == null || Number.isNaN(options.maxVisibleItems)
      ? 'null'
      : String(Math.max(0, Math.floor(options.maxVisibleItems)))
  return `!function(f,c){var s=document.currentScript,r=s&&s.parentElement;if(!r)return;var v=r.getAttribute("data-orientation")==="vertical",I=[],n=null,k=r.children,i,e;for(i=0;i<k.length;i++){e=k[i];if(e.hasAttribute("${OVERFLOW_LIST_ITEM_MARKER}"))I.push(e);else if(e.hasAttribute("${OVERFLOW_LIST_INDICATOR_MARKER}"))n=e}var S=getComputedStyle(r),P=function(t,a){return parseFloat(t[a])||0},A=function(){return v?r.clientHeight-P(S,"paddingTop")-P(S,"paddingBottom"):r.clientWidth-P(S,"paddingLeft")-P(S,"paddingRight")};if(!(A()>0))return;I.forEach(function(e){e.removeAttribute("hidden")});if(n)n.removeAttribute("hidden");var a=A(),g=P(S,v?"rowGap":"columnGap"),z=function(e){var b=e.getBoundingClientRect(),t=getComputedStyle(e);return v?b.height+P(t,"marginTop")+P(t,"marginBottom"):b.width+P(t,"marginLeft")+P(t,"marginRight")},it=I.map(function(e){var q=parseFloat(e.getAttribute("${OVERFLOW_LIST_ITEM_MARKER}"));return{s:z(e),p:e.hasAttribute("data-pinned"),q:isFinite(q)?q:0}}),ns=n?z(n):null,al=!!n&&n.getAttribute("${OVERFLOW_LIST_INDICATOR_MARKER}")==="always",o=[];it.forEach(function(x,j){if(!x.p)o.push(j)});o.sort(function(x,y){return it[x].q-it[y].q||(f==="end"?y-x:x-y)});var h=it.map(function(){return false}),m=c==null?it.length:c,cp=Math.min(o.length,Math.max(0,it.length-m)),x=0;for(;x<cp;x++)h[o[x]]=true;var F=function(w){var t=0,u=0;it.forEach(function(y,j){if(!h[j]){t+=y.s;u++}});if(w&&ns!=null){t+=ns;u++}return t+Math.max(0,u-1)*g<=a+.5},show;if(cp===0&&!al&&F(false))show=false;else{for(;x<o.length&&!F(true);x++)h[o[x]]=true;show=x>0||al}var N=0;I.forEach(function(e,j){if(h[j]){e.setAttribute("hidden","");N++}});if(n){if(show)n.setAttribute("data-hidden-count",String(N));else n.setAttribute("hidden","")}}(${JSON.stringify(options.collapseFrom)},${cap});`
}
