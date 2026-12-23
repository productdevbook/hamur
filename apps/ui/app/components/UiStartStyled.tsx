import { useCallback, useRef, useState } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import { runtimeVersion } from '../lib/runtimes'
import { startButtons, startMenu, startSlider, startSwitch } from '../lib/shapes/start'
import { UiMount } from './UiExample'

/** The previews with the cap on: `app/ui-previews/<id>` and the islands of the other frameworks. */
const DEMOS: [id: string, shape: string[]][] = [
  ['switch', startSwitch],
  ['slider', startSlider],
  ['dropdown-menu', startMenu],
  ['button-variants', startButtons],
]

export default function StyledParts({ fw }: { fw: FrameworkInfo }) {
  // Measured from the render that starts the framework's mounts to the last one's.
  const timing = useRef({ fw: '', start: 0, left: 0 })
  if (timing.current.fw !== fw.id)
    timing.current = { fw: fw.id, start: performance.now(), left: DEMOS.length }
  const [measured, setMeasured] = useState<{ fw: string; ms: number } | null>(null)
  const mounted = useCallback(() => {
    const t = timing.current
    t.left -= 1
    if (t.left === 0) setMeasured({ fw: t.fw, ms: Math.round(performance.now() - t.start) })
  }, [])
  return (
    <div className="ui-surface ui-kit" data-ui-landing-stage="">
      {DEMOS.map(([id, shape]) => (
        <div key={id} data-ui-landing-demo={id}>
          <UiMount key={fw.id} fw={fw} id={id} shape={shape} onMounted={mounted} />
        </div>
      ))}
      <p role="status" className="u-rendered">
        Rendered by{' '}
        <b>
          {fw.label} {runtimeVersion[fw.id]}
        </b>
        {/* Its room is kept: on a phone it is a line of its own. */}
        <span style={measured?.fw === fw.id ? undefined : { visibility: 'hidden' }}>
          {` · mounted in ${measured?.ms ?? 100} ms`}
        </span>
      </p>
    </div>
  )
}
