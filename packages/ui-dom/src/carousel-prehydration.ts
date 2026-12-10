import type { CarouselAlign, CarouselOrientation } from '@hamur/ui-core'

/**
 * The inline script of `Carousel.Viewport`'s `renderBeforeHydration`: rendered right after the
 * Viewport in server HTML, it scrolls the Viewport to the initial slide (its `index`-th child)
 * instantly, before the page is hydrated and the slides are measured. Its own copy of core's snap
 * rule (`getCarouselSnapPosition`), as a script that runs alone.
 */
export function getCarouselPrehydrationScript(options: {
  index: number
  orientation: CarouselOrientation
  align: CarouselAlign
}) {
  const index = Number.isFinite(options.index) ? Math.max(0, Math.floor(options.index)) : 0
  const vertical = options.orientation === 'vertical'
  return `!function(i,v,a){var s=document.currentScript,e=s&&s.previousElementSibling;if(!e||i<1)return;var c=e.children[i];if(!c)return;var r=e.getBoundingClientRect(),b=c.getBoundingClientRect(),l=!v&&getComputedStyle(e).direction==="rtl",n=v?e.clientHeight:e.clientWidth,t=v?r.top+e.clientTop:r.left+e.clientLeft,m=Math.max(0,(v?e.scrollHeight:e.scrollWidth)-n),z=v?b.height:b.width,o=l?t+n-b.right-e.scrollLeft:(v?b.top:b.left)-t+(v?e.scrollTop:e.scrollLeft),p=a==="center"?o+z/2-n/2:a==="end"?o+z-n:o;p=Math.min(Math.max(p,0),m);if(l)p=-p;e.scrollTo(v?{top:p,behavior:"instant"}:{left:p,behavior:"instant"})}(${index},${vertical},${JSON.stringify(options.align)});`
}
