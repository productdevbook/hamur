/**
 * The part of a page that moves the reader's app to Hamur Server: they press what it runs on and
 * copy the prompt for their coding agent. The keys and the prompt load when the window comes near.
 */
import { useRef } from 'react'
import type { Copy } from '../home/copy'
import { Rich } from '../home/text'
import { later } from '../lib/later'
import '../lib/move-app.css'
import { move } from '../lib/shapes/home'
import { useNear } from './near'
import { Wait } from './Wait'

const MoveCase = later(() => import('./MoveCase'))

export function MoveApp({ t }: { t: Pick<Copy, 'move' | 'copied'> }) {
  const box = useRef<HTMLDivElement>(null)
  const near = useNear(box, '600px')
  return (
    <div className="ma">
      <p className="ma-ask" id="move-ask">
        <Rich text={t.move.ask} />
      </p>
      <div ref={box} className="ma-case" data-wall="lime">
        <Wait shape={move} pending={!near}>
          <MoveCase t={t} askId="move-ask" />
        </Wait>
      </div>
    </div>
  )
}
