import { armTrigger } from "./arm.ts"

/** `"visible"`: an `IntersectionObserver` on `el`'s first element child, or on `el` without one. */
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
    observer.observe(el.firstElementChild ?? el)
    return () => observer.disconnect()
  }, signal)
}
