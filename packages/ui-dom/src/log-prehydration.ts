const MARGIN = '-(parseFloat(getComputedStyle(t).scrollMarginTop)||0)'

/** The script, with `find` the expression of the element `i` names and `margin` what is taken off its place. */
function getScript(value: string | undefined, find: string, margin = '') {
  const id = JSON.stringify(value ?? null).replace(/</g, '\\u003c')
  return `!function(i){var s=document.currentScript,e=s&&s.previousElementSibling;if(!e)return;var t=i&&${find},p=e.scrollHeight;if(t&&e.contains(t))p=e.scrollTop+t.getBoundingClientRect().top-e.getBoundingClientRect().top-e.clientTop-(parseFloat(getComputedStyle(e).scrollPaddingTop)||0)${margin};else if(!e.hasAttribute("data-following"))return;e.scrollTo({top:p,behavior:"instant"})}(${id});`
}

/**
 * The inline script of `Log.Viewport`'s `renderBeforeHydration`: rendered right after the Viewport
 * in server HTML, it scrolls the Viewport to its end at once, before the page is hydrated, when the
 * log follows its end (`data-following`). With `targetId` it scrolls to the element with that id
 * instead, following or not, when the Viewport holds it.
 */
export function getLogPrehydrationScript(options: { targetId?: string | undefined } = {}) {
  return getScript(options.targetId, 'document.getElementById(i)')
}

/** The same script for a component made of Log, with `selector` naming the element in the Viewport. */
export function getLogSelectorPrehydrationScript(selector: string | undefined) {
  return getScript(selector, 'e.querySelector(i)', MARGIN)
}
