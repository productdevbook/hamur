interface ScriptInput {
  /** What names the element. */
  value: string | undefined
  /** The expression of the element `i` names. */
  find: string
  /** What is taken off the element's place besides the scroll padding. */
  margin?: string
  /** What is done without the element. */
  missing?: string
}

function getScript({ value, find, margin = '', missing = '' }: ScriptInput) {
  const id = JSON.stringify(value ?? null).replace(/</g, '\\u003c')
  return `!function(i){var s=document.currentScript,e=s&&s.previousElementSibling;if(!e)return;var t=i&&${find},p=e.scrollHeight;if(t&&e.contains(t))p=e.scrollTop+t.getBoundingClientRect().top-e.getBoundingClientRect().top-e.clientTop-(parseFloat(getComputedStyle(e).scrollPaddingTop)||0)${margin};${missing}e.scrollTo({top:p,behavior:"instant"})}(${id});`
}

/**
 * The inline script of `Log.Viewport`'s `renderBeforeHydration`: rendered right after the Viewport
 * in server HTML, it scrolls the Viewport to its end at once, before the page is hydrated, when the
 * log follows its end (`data-following`). With `targetId` it scrolls to the element with that id
 * instead, following or not, when the Viewport holds it.
 */
export function getLogPrehydrationScript(options: { targetId?: string | undefined } = {}) {
  return getScript({
    value: options.targetId,
    find: 'document.getElementById(i)',
    missing: 'else if(!e.hasAttribute("data-following"))return;',
  })
}

/**
 * The same script for a component made of Log that opens at the first element `selector` names in
 * the Viewport, or without one at its end, following or not.
 */
export function getLogSelectorPrehydrationScript(selector: string | undefined) {
  return getScript({
    value: selector,
    find: 'e.querySelector(i)',
    margin: '-(parseFloat(getComputedStyle(t).scrollMarginTop)||0)',
  })
}
