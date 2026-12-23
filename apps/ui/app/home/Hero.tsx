/**
 * The first screen: a live part and a whole keyboard under it, whose lit keys are the ones the part
 * answers now (`lib/keys.ts`). The keys do what the reader's own do, so they are out of the tab
 * order and hidden from a screen reader; what the last one did is said in text.
 */
import { Tabs } from '@hamur/ui-react/tabs'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import type { DemoData } from '../../server/home'
import { Cap } from '../components/Cap'
import { Icon, type IconName } from '../components/icons'
import { useExampleStyles } from '../components/near'
import { Stage } from '../components/Stage'
import { setPlay, type Library } from '../lib/examples'
import { KEYS, watchKeys, type KeysState } from '../lib/keys'
import { stagePlan } from '../lib/stage'
import { isWeb, type DocsFramework } from '../lib/web'
import type { Copy } from './copy'
import { DEMOS, type Demo } from './demos'
import { movable, THUMB } from './range'
import { Lines, Rich } from './text'

const LABELS: Record<Demo, string> = {
  menu: 'Menu',
  slider: 'Slider',
  switch: 'Switch',
  select: 'Select',
  tabs: 'Tabs',
  dialog: 'Dialog',
}

export function Hero({
  t,
  total,
  demos,
  counts,
  fw,
}: {
  t: Pick<Copy, 'hero'>
  /** How many components there are. */
  total: number
  demos: Record<Demo, DemoData>
  /** How many components list each key. */
  counts: Record<string, number>
  fw: DocsFramework
}) {
  const [demo, setDemo] = useState<Demo>('menu')
  const stage = useRef<HTMLDivElement>(null)
  // The page links the first one's stylesheet itself.
  const ready = useExampleStyles(demo === 'menu' ? null : demo)
  const { file, data, keys } = demos[demo]
  const shown = useShown(stage)
  useEffect(() => {
    if (isWeb(fw)) return
    const library = fw.id as Library
    // Out of view the stage takes no popup: another part of the page may show the same example.
    setPlay(library, stagePlan(data, demo, library, shown ? stage.current : null, false))
    return () => setPlay(library, {})
  }, [data, demo, fw, shown])
  return (
    <section className="u-wall hm-hero" data-block="hero">
      <div className="hm-in">
        <div className="hm-top">
          <div className="hm-say">
            <h1>
              <Lines text={t.hero.title} />
            </h1>
            <p>{t.hero.lead}</p>
            <p className="hm-buttons">
              <a href="/handbook/quick-start" className="u-btn" data-variant="primary">
                {t.hero.start}
              </a>
              <a href="/components" className="u-btn" data-size="lg">
                {t.hero.all.replace('{n}', String(total))}
              </a>
            </p>
          </div>
          <Tabs.Root
            className="hm-live"
            value={demo}
            onValueChange={(value) => setDemo(value as Demo)}
          >
            <Tabs.List className="hm-tabs" aria-label={t.hero.component} activateOnFocus>
              {DEMOS.map((id) => (
                <Tabs.Tab key={id} value={id} data-demo={id}>
                  {LABELS[id]}
                </Tabs.Tab>
              ))}
            </Tabs.List>
            <Tabs.Panel
              value={demo}
              ref={stage}
              className="hm-screen"
              data-hm-stage={demo}
              tabIndex={-1}
            >
              {(demo === 'menu' || ready === demo) && (
                <Stage key={demo} page={demo} file={file} library={fw.id} className="cp-mount" />
              )}
            </Tabs.Panel>
          </Tabs.Root>
        </div>
        <Board t={t} stage={stage} demo={demo} keys={keys} counts={counts} />
      </div>
    </section>
  )
}

/** Whether the stage is in view, or holds an open dialog. */
function useShown(stage: RefObject<HTMLElement | null>) {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    const element = stage.current!
    const seen = new IntersectionObserver((entries) => {
      const inView = entries.at(-1)!.isIntersecting
      if (inView || !element.querySelector('[role="dialog"]')) setShown(inView)
    })
    seen.observe(element)
    return () => seen.disconnect()
  }, [stage])
  return shown
}

/** A key's name in the tables, its width and its legend; one with no name is on no table. */
type Key = [name: string, width?: number, legend?: string] | null

const letters = (row: string): Key[] => [...row].map((key) => [key])
const MAIN: Key[][] = [
  [['Escape'], ...letters('1234567890-='), ['Backspace', 2]],
  [['Tab', 1.5], ...letters('QWERTYUIOP[]'), ['\\', 1.5]],
  [['', 1.75, 'Caps'], ...letters("ASDFGHJKL;'"), ['Enter', 2.25]],
  [['Shift', 2.25], ...letters('ZXCVBNM,./'), ['Shift', 2.75]],
  [
    ['Control', 1.25],
    ['Alt', 1.25],
    ['Meta', 1.25],
    ['Space', 6.25],
    ['Meta', 1.25],
    ['Alt', 1.25],
    ['', 1.25, 'Fn'],
    ['Control', 1.25],
  ],
]
const SIDE: Key[][] = [
  [['Home'], ['PageUp']],
  [['End'], ['PageDown']],
  [['Delete'], null],
  [null, ['ArrowUp'], null],
  [['ArrowLeft'], ['ArrowDown'], ['ArrowRight']],
]
/** The last row where only one hand's width is there. */
const PHONE: Key[] = [
  ['Tab', 1.7],
  ['Space', 4.6],
  ['Enter', 2.3],
]
const ON_BOARD = new Set([...MAIN, ...SIDE].flat().map((key) => key?.[0]))
const ARROWS: Record<string, IconName> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

const RESTING: KeysState = { lit: new Set(), focused: false, said: '' }

/** The keys that answer, without the letters no option of the open list starts with. */
function answersOf(lit: Set<string>, stage: Element) {
  const active = document.activeElement
  const list = active?.closest('[role="menu"], [role="listbox"]')
  const starts = new Set(
    [...(list?.querySelectorAll('[role^="menuitem"], [role="option"]') ?? [])].map((option) =>
      option.textContent.match(/\p{L}/u)?.[0].toUpperCase(),
    ),
  )
  const slider = active?.closest(THUMB) ?? stage.querySelector(THUMB)
  const open = [...lit].filter((key) => !/^[A-Z]$/.test(key) || starts.has(key))
  return new Set(movable(open, slider))
}

function Board({
  t,
  stage,
  demo,
  keys,
  counts,
}: {
  t: Pick<Copy, 'hero'>
  stage: RefObject<HTMLDivElement | null>
  demo: Demo
  keys: DemoData['keys']
  counts: Record<string, number>
}) {
  const board = useRef<HTMLDivElement>(null)
  const [state, setState] = useState(RESTING)
  useEffect(() => {
    setState(RESTING)
    return watchKeys({
      stage: stage.current!,
      board: board.current!,
      rows: keys,
      ids: [demo],
      onChange: (next) => {
        const lit = answersOf(next.lit, stage.current!)
        setState((now) =>
          now.said === next.said && [...now.lit].join() === [...lit].join()
            ? now
            : { ...next, lit },
        )
      },
    })
  }, [stage, demo, keys])
  const count = [...state.lit].filter((key) => ON_BOARD.has(key)).length
  const caps = (row: Key[]) =>
    row.map((key, i) =>
      key ? (
        <BoardKey key={i} of={key} lit={state.lit.has(key[0])} counts={counts} />
      ) : (
        <i key={i} />
      ),
    )
  const drawn = useMemo(
    () => (
      <>
        <div className="hm-main">
          {MAIN.map((row, i) => (
            <div key={i}>{caps(row)}</div>
          ))}
          <div className="hm-thumbs">{caps(PHONE)}</div>
        </div>
        <div className="hm-side">
          {SIDE.map((row, i) => (
            <div key={i}>{caps(row)}</div>
          ))}
        </div>
      </>
    ),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `caps` reads these two
    [state.lit, counts],
  )
  return (
    <div ref={board} className="u-case hm-board" data-keyboard="">
      <p>
        <span role="status">
          {state.said ? <span lang="en">{state.said}</span> : t.hero.notes[demo]}
        </span>
        <span className="hm-count" data-keys-lit={count}>
          <Rich text={(count === 1 ? t.hero.one : t.hero.many).replace('{n}', String(count))} />
        </span>
        <span className="hm-legend">{t.hero.legend}</span>
      </p>
      <div className="hm-keys" aria-hidden="true">
        {drawn}
      </div>
    </div>
  )
}

function BoardKey({
  of: [name, width = 1, legend],
  lit,
  counts,
}: {
  of: [name: string, width?: number, legend?: string]
  lit: boolean
  counts: Record<string, number>
}) {
  const arrow = ARROWS[name]
  return (
    <Cap
      {...(name && { type: 'button', 'data-key': name, tabIndex: -1 })}
      width={width}
      lit={lit}
      off={!lit}
    >
      {arrow ? <Icon name={arrow} /> : <span>{legend ?? KEYS[name]?.label ?? name}</span>}
      {counts[name] && <i>{counts[name]}</i>}
    </Cap>
  )
}
