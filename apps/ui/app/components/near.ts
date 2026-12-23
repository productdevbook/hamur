/** What a part below the first screen waits for: the window near it. */
import { useEffect, useState, type RefObject } from 'react'

/** True once `ref` has been within `margin` of the window. */
export function useNear(ref: RefObject<Element | null>, margin = '200px') {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        seen.disconnect()
        setNear(true)
      },
      { rootMargin: margin },
    )
    seen.observe(ref.current!)
    return () => seen.disconnect()
  }, [ref, margin])
  return near
}
