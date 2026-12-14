import { armTrigger } from "./arm.ts"

const boxless = (el: Element): boolean => getComputedStyle(el).display === "contents"

const boxesIn = (el: Element): Element[] =>
  [...el.children].flatMap((child) => (boxless(child) ? boxesIn(child) : [child]))

/**
 * The elements whose boxes show `el`: its element children, through those with `display: contents`; without one, `el` itself,
 * or nothing when it has no box of its own.
 */
export function visibleTargets(el: Element): Element[] {
  const inside = boxesIn(el)
  return inside.length || boxless(el) ? inside : [el]
}

/**
 * `"visible"`: an `IntersectionObserver` on `visibleTargets(el)`, firing when any of them intersects. An element with neither
 * holds, until the trigger fires, an empty absolutely positioned `span` at its place in the page, which takes no room in the
 * layout, a flex or grid container's included.
 */
export function whenVisible(
  el: Element,
  { rootMargin = "0px", signal }: { rootMargin?: string; signal?: AbortSignal } = {},
): Promise<void> {
  return armTrigger((fire) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) fire()
      },
      { rootMargin },
    )
    const targets = visibleTargets(el)
    let marker: HTMLElement | undefined
    if (!targets.length) {
      marker = el.ownerDocument.createElement("span")
      marker.style.position = "absolute"
      el.append(marker)
      targets.push(marker)
    }
    for (const target of targets) observer.observe(target)
    return () => {
      observer.disconnect()
      marker?.remove()
    }
  }, signal)
}
