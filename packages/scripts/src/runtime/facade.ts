import type { HeadInput } from "hamur/app"

export const FACADE_ATTRIBUTE = "data-hamur-facade"

/** Static, so its CSP hash never changes; one capturing listener marks the facade a click reached before the app hydrated. On `window`, as the page stops that click there. */
export const FACADE_SCRIPT = `addEventListener("click",function(e){var t=e.target instanceof Element&&e.target.closest("[${FACADE_ATTRIBUTE}]");if(t)t.__hamurClicked=true},true)`

/** The one inline script a facade needs; the fixed key makes the head write it once however many facades render. */
export function facadeHead(): HeadInput {
  return { script: [{ key: "hamur-facade", innerHTML: FACADE_SCRIPT, tagPosition: "head" }] }
}

export const wasClicked = (el: Element): boolean => (el as { __hamurClicked?: boolean }).__hamurClicked === true
