export interface IndicatorPrehydrationOptions {
  /** The selector of the indicator's container, with double quotes only. */
  container: string
  /** An expression for the active target in the container `e`. */
  find: string
  /** The attribute the target has while it is active. */
  marker: string
  /** The start of the custom properties' names. */
  prefix: string
  /** Whether it is placed once more in the frame it is first painted in, after what a later script moved. */
  follow?: boolean | undefined
  /** Whether the container is scrolled to the target, as `scrollIntoViewIfNeeded` does. */
  scroll?: boolean | undefined
}

/** Dispatched on an indicator as its part binds: from then on the client places it, not a script that follows. */
export const INDICATOR_BOUND_EVENT = 'hamur-indicator-bound'

const SCROLL =
  'function k(a,b){const c=getComputedStyle(e),d=getComputedStyle(n),p=(t,e)=>parseFloat(t[e])||0;if(!/auto|scroll/.test(c.overflowX)||e.scrollWidth<=e.clientWidth)return;const g=a-p(d,"scrollMarginLeft")-p(c,"scrollPaddingLeft"),r=a+b+p(d,"scrollMarginRight")-e.clientWidth+p(c,"scrollPaddingRight"),x=e.scrollLeft;e.scrollTo({left:"rtl"===c.direction?g<x?g:Math.max(r,x):r>x?r:Math.min(g,x),behavior:"instant"})}'

/**
 * The inline script that runs from server HTML right after an indicator and places it over the active
 * target before the first paint: the minified source of upstream's
 * `tabs/indicator/prehydrationScript.template.js`, with its names as options.
 */
export function getIndicatorPrehydrationScript(options: IndicatorPrehydrationOptions) {
  const scroll = options.scroll ? SCROLL : ''
  // prettier-ignore
  return `!function(){const t=document.currentScript.previousElementSibling;if(!t)return;const e=t.closest('${options.container}');if(!e)return;const n=${options.find};if(!n)return;const o=getComputedStyle(n);if("none"!==o.transform||"none"!==o.translate||"none"!==o.rotate||"none"!==o.scale)return;function r(t){let e=0,n=0,o=t;for(;null!=o;){e+=o.offsetLeft,n+=o.offsetTop;const t=o.offsetParent;null!=t&&(e+=t.clientLeft,n+=t.clientTop),o=t}return{left:e,top:n}}function i(){let m=n;for(;m&&m!==e;)m=m.offsetParent;const{width:o,height:i}=function(t){const e=getComputedStyle(t);let n=parseFloat(e.width)||0,o=parseFloat(e.height)||0;return(Math.round(n)!==t.offsetWidth||Math.round(o)!==t.offsetHeight)&&(n=t.offsetWidth,o=t.offsetHeight),{width:n,height:o}}(n),l=function(t,e){const n=r(t),o=r(e);let i=n.left-o.left-e.clientLeft,l=n.top-o.top-e.clientTop,s=t.parentElement;for(;null!=s&&s!==e;)i-=s.scrollLeft,l-=s.scrollTop,s=s.parentElement;return{left:i,top:l}}(n,e),s=Math.min(l.left,e.scrollWidth-o),f=Math.min(l.top,e.scrollHeight-i),c=(m?e.clientWidth:e.scrollWidth)-s-o,u=(m?e.clientHeight:e.scrollHeight)-f-i;function h(e,n){t.style.setProperty(\`${options.prefix}\${e}\`,\`\${n}px\`)}return h("left",s),h("right",c),h("top",f),h("bottom",u),h("width",o),h("height",i),o>0&&i>0&&(${scroll?"k(l.left,o),":""}t.removeAttribute("hidden"),!0)}${scroll}if(${options.follow?"i(),":"i()||"}"undefined"==typeof ResizeObserver)return;let l,s;function f(){s.disconnect(),clearTimeout(l)}s=new ResizeObserver(()=>{t.isConnected&&${options.follow?"":'t.hasAttribute("hidden")&&'}n.hasAttribute("${options.marker}")?i()&&f():f()}),s.observe(n),l=setTimeout(f,1e4)${options.follow?`,t.addEventListener("${INDICATOR_BOUND_EVENT}",f,{once:!0})`:""}}();`
}
