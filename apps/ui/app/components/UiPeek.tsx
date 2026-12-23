/** `Peek` for the styled layer's list: the item's preview, live in the page's framework, and its command. */
import { useEffect, useRef, useState } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import type { UiItem } from '../lib/ui-code'
import { hasUiExample } from '../lib/ui-examples'
import { Command } from './parts'
import { UiMount } from './UiExample'
import '../lib/peek.css'

export function UiPeek({
  item,
  about,
  fw,
  command,
}: {
  item: UiItem
  /** What it stands on, in one line. */
  about: string
  fw: FrameworkInfo
  command: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { rootMargin: '200px' },
    )
    seen.observe(box.current!)
    return () => seen.disconnect()
  }, [])
  return (
    <aside className="u-peek" aria-label="Preview" data-peek={item.name}>
      <div ref={box} className="u-peek-stage ui-surface">
        {!hasUiExample(fw.id, item.name) ? (
          <p className="cp-stage-note">No {fw.label} preview yet. Its page has the files.</p>
        ) : (
          near && <UiMount key={`${fw.id}/${item.name}`} fw={fw} id={item.name} />
        )}
      </div>
      <h3>{item.title}</h3>
      <p>{about}</p>
      <Command command={command} label={`${item.title} command`} />
      <p>
        <a className="u-btn" data-variant="primary" href={`/ui/components/${item.name}`}>
          Open {item.title}
        </a>
      </p>
    </aside>
  )
}
