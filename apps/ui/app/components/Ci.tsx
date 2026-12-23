/** The CI strip's place above the footer: the server's HTML, until the window comes near. */
import { lazy, memo, Suspense, useEffect, useRef } from 'react'
import type { Chrome } from '../home/chrome'
import { useNear } from './near'

let approach = () => {}
const near = new Promise<void>((resolve) => (approach = resolve))
const load = () => import('./CiStrip')
// React keeps the server's HTML of a boundary whose component has not loaded yet.
const CiStrip = lazy(() => (import.meta.server ? load() : near.then(load)))

type Props = { lang: Chrome['lang']; words: Chrome['ci'] }

// A render of the boundary before its component is there would drop that HTML.
const Strip = memo(function Strip(props: Props) {
  return (
    <Suspense>
      <CiStrip {...props} />
    </Suspense>
  )
})

export function Ci(props: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useNear(ref, '400px')
  useEffect(() => {
    if (close || !ref.current!.firstElementChild) approach()
  }, [close])
  return (
    <div className="ci" ref={ref}>
      <Strip {...props} />
    </div>
  )
}
