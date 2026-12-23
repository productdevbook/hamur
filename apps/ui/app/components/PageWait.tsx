/**
 * The sign of a page that is on its way: three keys under the header, typing. `app.tsx` renders it once
 * for every page, with its look and the one of a late part (`Down.tsx`), and `lib/page-wait.ts` turns it
 * on. Until the page's script runs, the sign comes by itself after three seconds, so a slow first visit
 * says so too.
 */
import { onBeforeNavigate, useNavigation, useRouter } from '@hamur/adapter-react'
import { useEffect, type CSSProperties } from 'react'
import { aheadOfPress, pageWait, pageWaitLoading } from '../lib/page-wait-ahead'
import type { WaitWords } from '../lib/wait-words'
import signLook from '../lib/page-wait.css?inline'
import partLook from '../lib/wait.css?inline'

// After the page's own content, so that no first paint waits for it. React leaves the server's text as it is.
const LOOK = { __html: import.meta.server ? signLook + partLook : '' }

let watched = false

export function PageWait({ words }: { words: WaitWords }) {
  const now = useNavigation()
  const { navigate } = useRouter()
  useEffect(() => {
    if (!watched) aheadOfPress(true)
    watched = true
  }, [])
  useEffect(() => {
    if (now.state !== 'loading') return pageWait()?.end()
    let on = true
    void pageWaitLoading()?.then((wait) => on && wait?.begin())
    return () => {
      on = false
    }
  }, [now])
  onBeforeNavigate((navigation) => {
    const { from, to } = navigation
    if (navigator.onLine || !to || !pageWait() || to.path === from?.path) return
    navigation.cancel()
    pageWait()!.offline(() => void navigate(to.fullPath))
  })
  return (
    <>
      <style dangerouslySetInnerHTML={LOOK} suppressHydrationWarning />
      <div className="wait">
        <i />
        <i />
        <i />
        <span
          aria-hidden="true"
          data-slow={words.slow}
          data-gone={words.gone}
          data-offline={words.offline}
          data-again={words.again}
        />
        <button
          type="button"
          className="u-cap"
          style={{ '--u': '36px', width: 'auto' } as CSSProperties}
          data-lit=""
        >
          {words.again}
        </button>
        <p role="status" className="sr" />
      </div>
    </>
  )
}
