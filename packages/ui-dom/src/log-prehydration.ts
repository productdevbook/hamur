/**
 * The inline script of `Log.Viewport`'s `renderBeforeHydration`: rendered right after the Viewport
 * in server HTML, it scrolls the Viewport to its end at once, before the page is hydrated, when the
 * log follows its end (`data-following`). With `targetId` it scrolls to the element with that id
 * instead, following or not, when the Viewport holds it.
 */
export function getLogPrehydrationScript(options: { targetId?: string | undefined } = {}) {
  const id = JSON.stringify(options.targetId ?? null).replace(/</g, '\\u003c')
  return `!function(i){var s=document.currentScript,e=s&&s.previousElementSibling;if(!e)return;var t=i&&document.getElementById(i),p=e.scrollHeight;if(t&&e.contains(t))p=e.scrollTop+t.getBoundingClientRect().top-e.getBoundingClientRect().top-e.clientTop-(parseFloat(getComputedStyle(e).scrollPaddingTop)||0);else if(!e.hasAttribute("data-following"))return;e.scrollTo({top:p,behavior:"instant"})}(${id});`
}
