/** The styled layer: one press of Enter runs its command, and the file it writes is on the page. */
import { useRef, useState } from 'react'
import type { HomeData } from '../../server/home'
import { frameworkById, frameworks } from '../../../ui-showcase/src/shared'
import { Cap } from '../components/Cap'
import { Wait } from '../components/Wait'
import { dressed } from '../lib/shapes/home'
import { useShortcuts } from '../lib/shortcuts'
import type { Copy } from './copy'
import { KitMount } from './kit'
import { Shown } from './Shown'

export function Dressed({
  t,
  fw,
  styled,
}: {
  t: Pick<Copy, 'dressed' | 'copy' | 'copied'>
  fw: string
  styled: NonNullable<HomeData['styled']>
}) {
  const board = useRef<HTMLDivElement>(null)
  const [ran, setRan] = useState(0)
  const run = () => setRan((n) => n + 1)
  useShortcuts(board, (key) => {
    const active = document.activeElement
    if (key !== 'Enter' || (active && active !== document.body && active.id !== 'main'))
      return false
    run()
    return true
  })
  const shown = frameworkById(fw) ?? frameworks[0]
  const file = styled.files[shown.id]
  return (
    <>
      <div className="hm-head">
        <h2>{t.dressed.title}</h2>
        <p className="hm-lead">{t.dressed.lead.replace('{n}', String(styled.count))}</p>
      </div>
      <div ref={board} className="u-case hm-term">
        <Cap name="Enter" size={64} data-key="Enter" lit aria-label={t.dressed.run} onClick={run} />
        <div>
          <code>{file.command}</code>
          {fw === 'web' && <p>{t.dressed.web}</p>}
          <p role="status">{ran ? t.dressed.done.replace('{file}', file.name) : t.dressed.ask}</p>
        </div>
      </div>
      <div className="hm-landing" data-ran={ran ? '' : undefined}>
        <div>
          {ran ? (
            <Shown key={`${ran}${shown.id}`} t={t} name={file.name} html={file.html} />
          ) : (
            <p>{t.dressed.empty}</p>
          )}
        </div>
        <div>
          <div className="hm-stage ui-surface">
            {ran > 0 && (
              <Wait shape={dressed}>
                <KitMount key={ran} fw={shown} id="switch" shape={dressed} />
              </Wait>
            )}
          </div>
          <p className="hm-buttons">
            <a href="/ui" className="u-btn" data-variant="primary">
              {t.dressed.layer}
            </a>
            <a href="/ui/create" className="u-btn" data-size="lg">
              {t.dressed.theme}
            </a>
          </p>
        </div>
      </div>
    </>
  )
}
