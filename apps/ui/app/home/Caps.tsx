/** The drawing of a key whose cap the reader changes, and the same parts wearing each look. */
import { useEffect, useRef, useState } from 'react'
import { useNear } from '../components/near'
import { SwitchDrawing } from '../components/SwitchDrawing'
import { Wait } from '../components/Wait'
import { CAPS, type CapId } from '../lib/caps'
import { later } from '../lib/later'
import { UI_ON } from '../lib/nav'
import { kit, looks } from '../lib/shapes/home'
import { useShortcuts } from '../lib/shortcuts'
import type { Copy } from './copy'

const LookSet = later(() => import('./LookSet'))
const KitLook = later(() => import('./KitLook'))

const SHOWN = CAPS.filter(({ id }) => UI_ON || id !== 'kit')
/** How long the old cap takes to come off: the drawing's own transition. */
const OFF = 160

export function Caps({ t }: { t: Pick<Copy, 'caps'> }) {
  const [cap, setCap] = useState<CapId>('soft')
  const [drawn, setDrawn] = useState<CapId>('soft')
  const [lift, setLift] = useState(0)
  const [pressed, setPressed] = useState(false)
  const board = useRef<HTMLDivElement>(null)
  const near = useNear(board)
  useEffect(() => {
    if (cap === drawn) return
    setLift(1)
    const on = setTimeout(() => {
      setDrawn(cap)
      setLift(0)
      setPressed(true)
    }, OFF)
    return () => clearTimeout(on)
  }, [cap, drawn])
  useEffect(() => {
    if (!pressed) return
    const up = setTimeout(() => setPressed(false), OFF)
    return () => clearTimeout(up)
  }, [pressed])
  useShortcuts(board, (key) => {
    const next = SHOWN[Number(key) - 1]
    if (next) setCap(next.id)
    return !!next
  })
  return (
    <div className="hm-caps">
      <SwitchDrawing
        cap={drawn}
        lift={lift}
        pressed={pressed}
        onLift={setLift}
        label={t.caps.drawing}
        look={t.caps.look}
        work={t.caps.work}
        workLine={t.caps.line}
        bare={t.caps.bare}
      />
      <div>
        <h2>{t.caps.title}</h2>
        <p className="hm-lead">{t.caps.lead}</p>
        <div ref={board} className="hm-tray" role="group" aria-label={t.caps.group}>
          {SHOWN.map(({ id }, i) => (
            <button
              key={id}
              type="button"
              data-look={id}
              data-key={i + 1}
              aria-pressed={cap === id}
              onClick={() => setCap(id)}
            >
              <i />
              <span>{t.caps.names[id]}</span>
            </button>
          ))}
        </div>
        <div className="hm-looks" data-look={cap}>
          <Wait key={String(cap === 'kit')} shape={cap === 'kit' ? kit : looks} pending={!near}>
            {cap === 'kit' ? <KitLook /> : <LookSet t={t} look={cap} />}
          </Wait>
        </div>
      </div>
    </div>
  )
}
