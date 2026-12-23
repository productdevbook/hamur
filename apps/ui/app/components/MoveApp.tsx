/**
 * The part of a page that moves the reader's app to Hamur Server: they press what it runs on and
 * copy the prompt for their coding agent. The keys and the prompt load when the window comes near.
 */
import { lazy, Suspense, useRef } from 'react'
import type { Copy } from '../home/copy'
import { Rich } from '../home/text'
import '../lib/move-app.css'
import { useNear } from './near'

const MoveCase = lazy(() => import('./MoveCase'))

export function MoveApp({ t }: { t: Pick<Copy, 'move' | 'copied'> }) {
  const box = useRef<HTMLDivElement>(null)
  const near = useNear(box, '600px')
  return (
    <div className="ma">
      <p className="ma-ask" id="move-ask">
        <Rich text={t.move.ask} />
      </p>
      <div ref={box} className="ma-case" data-wall="lime">
        {near && (
          <Suspense>
            <MoveCase t={t} askId="move-ask" />
          </Suspense>
        )}
      </div>
    </div>
  )
}
