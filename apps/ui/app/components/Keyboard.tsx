/**
 * The keys of a live example, under it: the ones its focused part answers now are lit, a press of
 * a real key lowers the drawn one, and a press of a drawn one is a real key event in the example
 * (`lib/keys.ts`). The drawn keys are out of the tab order, since the real keys do the same.
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { drawnKeys, watchKeys, type KeyRow, type KeysState } from '../lib/keys'
import { Cap } from './Cap'

const RESTING: KeysState = { lit: new Set(), focused: false, said: '' }

const same = (a: KeysState, b: KeysState) =>
  a.focused === b.focused && a.said === b.said && [...a.lit].join() === [...b.lit].join()

export function Keyboard({
  stage,
  rows,
  ids,
  label,
  rest = 'Press Enter to go to the example, or press a key here.',
  about = `The table under Keyboard says what each key does in ${label}.`,
}: {
  /** The element with the example in it. */
  stage: RefObject<HTMLElement | null>
  rows: KeyRow[]
  /** The components on the stage, by their docs id, the page's first. */
  ids: string[]
  label: string
  /** What it says before the example has focus. */
  rest?: string
  /** Where a screen reader finds what the keys do. */
  about?: string
}) {
  const board = useRef<HTMLDivElement>(null)
  const [state, setState] = useState(RESTING)
  const keys = useMemo(() => {
    const named = drawnKeys(rows)
    // What Escape closes, a button opens: the tables leave out that a button takes Enter and Space.
    return named.includes('Escape') && !named.includes('Enter')
      ? drawnKeys([...rows, { chords: [['Enter'], ['Space']], does: '', part: '' }])
      : named
  }, [rows])
  const watched = ids.join()
  useEffect(() => {
    if (!stage.current || !board.current || !rows.length) return
    return watchKeys({
      stage: stage.current,
      board: board.current,
      rows,
      ids: watched.split(','),
      onChange: (next) => setState((now) => (same(now, next) ? now : next)),
    })
  }, [stage, rows, watched])
  if (!keys.length) return null
  const count = keys.filter((key) => state.lit.has(key)).length
  return (
    <div ref={board} className="u-case u-keys" data-keyboard="">
      <div role="group" aria-label={`Keys of ${label}`} className="u-keys-caps">
        {keys.map((key) => (
          <Cap
            key={key}
            type="button"
            name={key}
            size={54}
            tabIndex={-1}
            data-key={key}
            off={!state.lit.has(key)}
            lit={state.lit.has(key)}
          />
        ))}
      </div>
      <p>
        <span className="u-keys-count" data-keys-lit={count}>
          {count === 1 ? '1 key answers now' : `${count} keys answer now`}
        </span>
        <span>{state.said || (state.focused ? 'Press one of the lit keys.' : rest)}</span>
        <span className="sr">
          {about} Your own keyboard does the same as these buttons once the example has focus.
        </span>
      </p>
    </div>
  )
}
