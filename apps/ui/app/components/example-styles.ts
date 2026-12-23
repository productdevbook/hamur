import { useEffect, useState } from 'react'
import { exampleStyles } from '../lib/examples'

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
