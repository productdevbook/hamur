/**
 * A `/ui` example alone, live, without the styled layer's stylesheet: `UiExample` links it with the
 * page, and the home page asks for it when it shows an example (`home/kit.ts`).
 */
import { useHydrated } from '@hamur/adapter-react'
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import { uiExampleOf } from '../lib/ui-examples'
import '../lib/component-page.css'

/** Tells the stage when React has committed the example. */
function Committed({ onCommit, children }: { onCommit: () => void; children: ReactNode }) {
  useEffect(onCommit, [onCommit])
  return children
}

/**
 * The example alone, live: React's in the page's tree, any other library as an island. For a
 * page that shows several at once; `onMounted` runs once it is on
 * the page.
 */
export function UiMount({
  fw,
  id,
  onMounted,
}: {
  fw: FrameworkInfo
  id: string
  onMounted?: () => void
}) {
  const hydrated = useHydrated()
  const Example = uiExampleOf(fw.id, id)
  const host = useRef<HTMLDivElement>(null)
  const done = useRef(onMounted)
  done.current = onMounted
  const mounted = useMemo(() => () => done.current?.(), [])
  // An island is on the page when its element holds the library's output.
  useEffect(() => {
    const element = host.current
    if (!element || !hydrated || !Example || fw.id === 'react') return
    const ready = () => element.querySelector('hamur-island')?.firstElementChild
    if (ready()) return mounted()
    const observer = new MutationObserver(() => {
      if (!ready()) return
      observer.disconnect()
      mounted()
    })
    observer.observe(element, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [Example, fw.id, hydrated, mounted])
  return (
    <div ref={host} className="cp-mount">
      {hydrated && Example && (
        <Suspense fallback={null}>
          {fw.id === 'react' ? (
            <Committed onCommit={mounted}>
              <Example />
            </Committed>
          ) : (
            <Example />
          )}
        </Suspense>
      )}
    </div>
  )
}
