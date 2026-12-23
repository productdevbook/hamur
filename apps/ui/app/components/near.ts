/** What a live look below the first screen waits for: the window near it, and its example's stylesheet. */
import { useEffect, useState, type RefObject } from 'react'
import { exampleStyles } from '../lib/examples'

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

/** Puts the stylesheet of docs page `page`'s examples on the page; its id once the sheet has loaded. */
export function useExampleStyles(page: string | null) {
  const [ready, setReady] = useState<string | null>(null)
  useEffect(() => {
    if (!page) return
    let live = true
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    const show = () => live && setReady(page)
    sheet.onload = show
    sheet.onerror = show
    void exampleStyles(page).then((url) => {
      if (!live) return
      if (!url) return show()
      sheet.href = url
      document.head.append(sheet)
    })
    return () => {
      live = false
      sheet.remove()
    }
  }, [page])
  return ready
}
