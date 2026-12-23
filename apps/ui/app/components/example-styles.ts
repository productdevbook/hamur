import { useCallback, useEffect, useState } from 'react'
import { exampleStyles } from '../lib/examples'

/** Puts the stylesheet of docs page `page`'s examples on the page: whether it is there, or did not come. */
export function useExampleStyles(page: string | null) {
  const [came, setCame] = useState<{ page: string; failed: boolean } | null>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!page) return
    let live = true
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    const settle = (failed: boolean) => live && setCame({ page, failed })
    sheet.onload = () => settle(false)
    sheet.onerror = () => settle(true)
    exampleStyles(page).then(
      (url) => {
        if (!live) return
        if (!url) return settle(false)
        sheet.href = url
        document.head.append(sheet)
      },
      () => settle(true),
    )
    return () => {
      live = false
      sheet.remove()
    }
  }, [page, tries])
  const retry = useCallback(() => {
    setCame(null)
    setTries((n) => n + 1)
  }, [])
  const here = came?.page === page ? came : null
  return { ready: !!here && !here.failed, failed: !!here?.failed, retry }
}
