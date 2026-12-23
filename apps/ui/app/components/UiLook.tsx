/** The frame of a styled part's live look: its stage, its name and its command. */
import type { ReactNode, Ref } from 'react'
import type { UiItem } from '../lib/ui-code'
import { Command } from './parts'
import '../lib/peek.css'

export function UiLook({
  item,
  about,
  command,
  stage,
  children,
}: {
  item: UiItem
  /** What it stands on, in one line. */
  about: string
  command: string
  stage?: Ref<HTMLDivElement>
  /** What stands on the stage. */
  children: ReactNode
}) {
  return (
    <aside className="u-peek" aria-label="Preview" data-peek={item.name}>
      <div ref={stage} className="u-peek-stage ui-surface">
        {children}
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
