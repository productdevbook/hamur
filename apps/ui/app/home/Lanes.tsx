/**
 * One Slider from each framework's own package, moved by the same key: a drawn one goes to all six,
 * and a real one in a slider goes to the other five too.
 */
import { useEffect, useRef, useState } from 'react'
import type { HomeData } from '../../server/home'
import { Cap } from '../components/Cap'
import { useExampleStyles } from '../components/example-styles'
import { useNear } from '../components/near'
import { Command } from '../components/parts'
import { Stage } from '../components/Stage'
import { Wait } from '../components/Wait'
import { keyName, rowOf } from '../lib/keys'
import { lane } from '../lib/shapes/home'
import type { DocsFramework } from '../lib/web'
import type { Copy } from './copy'
import { FRAMEWORKS } from './frameworks'
import { movable, rangeOf, THUMB } from './range'
import { Rich } from './text'
import { Shown } from './Shown'

const KEYS = ['ArrowLeft', 'ArrowRight', 'PageUp', 'Home', 'End']

type Values = Record<string, number>

export function Lanes({
  t,
  fw,
  onFramework,
  slider,
  code,
}: {
  t: Pick<Copy, 'hero' | 'lanes' | 'copy' | 'copied'>
  fw: DocsFramework
  onFramework: (id: string) => void
  slider: HomeData['slider']
  code: HomeData['code']
}) {
  const box = useRef<HTMLDivElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const near = useNear(box, '500px')
  const { ready, failed, retry } = useExampleStyles(near ? 'slider' : null)
  const [values, setValues] = useState<Values>({})
  const [first, setFirst] = useState<Values>({})
  const [lit, setLit] = useState<string[]>([])
  const [said, setSaid] = useState('')

  const thumbs = () =>
    [...box.current!.querySelectorAll('[data-lane]')].flatMap((lane) => {
      const thumb = lane.querySelector<HTMLElement>(THUMB)
      return thumb ? [[(lane as HTMLElement).dataset.lane!, thumb] as const] : []
    })
  const send = (key: string, except?: Element) => {
    const active = document.activeElement
    for (const [, thumb] of thumbs())
      if (thumb !== except)
        thumb.dispatchEvent(
          new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }),
        )
    if (document.activeElement !== active && active instanceof HTMLElement)
      active.focus({ preventScroll: true })
    setSaid(rowOf(slider.keys, key, [])?.does ?? '')
  }

  useEffect(() => {
    if (!ready) return
    const element = box.current!
    let frame = 0
    const read = () => {
      frame = 0
      const all = thumbs()
      const next = Object.fromEntries(all.map(([id, thumb]) => [id, rangeOf(thumb).value]))
      setValues((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next))
      setFirst((now) => (all.every(([id]) => id in now) ? now : { ...next, ...now }))
      setLit(all[0] ? movable(KEYS, all[0][1]) : [])
    }
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => (frame = requestAnimationFrame(read)))
    }
    const drawn = new MutationObserver(later)
    drawn.observe(element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'aria-valuenow'],
    })
    const lower = (e: KeyboardEvent, down: boolean) =>
      board.current
        ?.querySelector(`[data-key="${CSS.escape(keyName(e.key))}"]`)
        ?.toggleAttribute('data-down', down)
    const onDown = (e: KeyboardEvent) => {
      const thumb = (e.target as Element).closest(THUMB)
      if (!thumb || !e.isTrusted || !rowOf(slider.keys, keyName(e.key), [])) return
      lower(e, true)
      send(e.key, thumb)
      later()
    }
    const onUp = (e: KeyboardEvent) => lower(e, false)
    // A slider keeps the keys it takes from what is around it.
    element.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp)
    element.addEventListener('input', later)
    later()
    return () => {
      drawn.disconnect()
      cancelAnimationFrame(frame)
      element.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp)
      element.removeEventListener('input', later)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `send` and `thumbs` read refs
  }, [ready])

  return (
    <div className="hm-lanes">
      <div ref={box}>
        <div ref={board} className="u-case hm-lane-keys">
          <div role="group" aria-label={t.lanes.keys}>
            {KEYS.map((key) => (
              <Cap
                key={key}
                name={key}
                size={48}
                tabIndex={-1}
                data-key={key}
                lit={lit.includes(key)}
                off={!lit.includes(key)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => send(key)}
              />
            ))}
          </div>
          <p>
            <span className="hm-count" data-keys-lit={lit.length}>
              <Rich
                text={(lit.length === 1 ? t.hero.one : t.hero.many).replace(
                  '{n}',
                  String(lit.length),
                )}
              />
            </span>
            <span role="status">{said ? <span lang="en">{said}</span> : t.lanes.hint}</span>
          </p>
        </div>
        {FRAMEWORKS.map(({ id, label }) => (
          <div key={id} className="hm-lane" data-lane={id}>
            <Cap size={46} aria-pressed={fw.id === id} onClick={() => onFramework(id)}>
              <span>{label}</span>
            </Cap>
            <div>
              <Wait
                shape={lane}
                fluid
                pending={!ready}
                failed={failed}
                quiet={id !== fw.id}
                onRetry={retry}
              >
                <Stage page="slider" file="Slider" library={id} className="cp-mount" />
              </Wait>
            </div>
            <code>
              <Event name={slider.events[id]} value={values[id]} moved={values[id] !== first[id]} />
            </code>
          </div>
        ))}
      </div>
      <div className="hm-lane-code">
        <Shown
          t={t}
          name={t.lanes.code.replace('{framework}', FRAMEWORKS.find((f) => f.id === fw.id)!.label)}
          html={code[fw.id]}
        />
        <Command command={`npm install @hamur/ui-${fw.id}`} />
      </div>
    </div>
  )
}

/** The event's name in the framework, with its value once the slider has moved. */
function Event({ name, value, moved }: { name: string; value?: number; moved: boolean }) {
  if (!moved || value === undefined) return name
  const call = name.startsWith('on')
  return (
    <>
      {name}
      {call ? '(' : ' '}
      <b>{value}</b>
      {call && ')'}
    </>
  )
}
