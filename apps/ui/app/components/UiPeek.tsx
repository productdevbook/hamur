/** `Peek` for the styled layer's list: the item's preview, live in the page's framework, and its command. */
import { useEffect, useRef, useState } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import type { UiItem } from '../lib/ui-code'
import { hasUiExample } from '../lib/ui-examples'
import { useLookShape } from '../lib/look-shapes'
import { UiMount } from './UiExample'
import { UiLook } from './UiLook'
import { Down } from './Down'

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
  const shape = useLookShape('styled', item.name)
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { rootMargin: '200px' },
    )
    seen.observe(box.current!)
    return () => seen.disconnect()
  }, [])
  return (
    <UiLook item={item} about={about} command={command} stage={box}>
      {!hasUiExample(fw.id, item.name) ? (
        <p className="cp-stage-note">No {fw.label} preview yet. Its page has the files.</p>
      ) : near ? (
        <UiMount key={`${fw.id}/${item.name}`} fw={fw} id={item.name} />
      ) : (
        <Down shape={shape} />
      )}
    </UiLook>
  )
}
