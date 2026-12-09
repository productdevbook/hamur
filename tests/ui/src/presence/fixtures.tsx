import * as React from 'react'
import * as PresenceModule from '@base-ui/react/presence'
import { onTestFinished } from 'vitest'
import { screen } from '@mui/internal-test-utils'
import { renderedAttributeNames } from '../neutral/hydration'

/**
 * Shared by the Presence suite. Upstream keeps this logic in internal hooks with no public part:
 * decision 86 (`docs/design/log/presence.md`, rows 1 to 34) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `Presence`, and the suite skips (`ported`) instead of failing to link.
 */
const namespace = PresenceModule as Record<string, any>

export const Presence = namespace.Presence
export const ported = Presence != null

/** Row 14's warning, from the first word that is the part's own to the last. */
export const FOCUS_WARNING =
  /Base UI: .*Presence started its exit while focus was inside it, so focus moves to the document body when the element becomes inert\. Keyboard and screen reader users lose their place\. Move focus to another element before setting `present` to false\./s

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryTestId = (id: string) => screen.queryByTestId(id)

/** An element's attribute names that are the part's state (not the test's id, the app's class or
 * `data-slot`, which names the part in every state: decision 90). */
export function names(element: Element | null): string[] | null {
  if (element === null) {
    return null
  }
  return renderedAttributeNames(element)
    .filter((name) => name !== 'data-testid' && name !== 'class' && name !== 'data-slot')
    .toSorted()
}

/** What the part's element holds now, by test id: its attribute names, or null when it is not in the document. */
export function stateOf(id = 'presence') {
  return names(document.querySelector(`[data-testid="${id}"]`))
}

export const OPEN = ['data-open']
export const STARTING = ['data-open', 'data-starting-style']
export const EXITING = ['data-closed', 'data-ending-style', 'inert']
export const HIDDEN = ['data-closed', 'hidden']

export interface AttributeChange {
  target: Element
  name: string
  oldValue: string | null
  value: string | null
}

export interface Batch {
  changes: AttributeChange[]
  /** The state of each watched element at the end of the batch (`stateOf`). */
  seen: Record<string, string[] | null>
}

export interface Log {
  batches: Batch[]
  /** The state of each watched element when the watch began. */
  initial: Record<string, string[] | null>
  /** Delivers the records the observer has not yet delivered. */
  flush(): void
  stop(): void
  /** The states of one element in order, consecutive duplicates removed, starting with the first. */
  lifecycle(id?: string): Array<string[] | null>
  /** The attribute changes of one element, with the index of the batch that held each. */
  changesOf(
    name: string,
    id?: string,
  ): Array<{ batch: number; kind: 'added' | 'removed'; change: AttributeChange }>
}

const equal = (a: string[] | null, b: string[] | null) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Observes the whole document and records, after each batch of mutations (the writes of one
 * synchronous run, which no frame can fall between), the state of the elements named by `ids` and
 * every attribute change. "In one commit" and "no frame without" are asserted on these records.
 */
export function watch(ids: string[] = ['presence']): Log {
  const batches: Batch[] = []
  const snapshotNow = () => Object.fromEntries(ids.map((id) => [id, stateOf(id)]))
  const initial = snapshotNow()

  const handle = (records: MutationRecord[]) => {
    if (records.length === 0) {
      return
    }
    const changes: AttributeChange[] = []
    const last = new Map<Element, Map<string, AttributeChange>>()
    for (const record of records) {
      if (record.type !== 'attributes' || record.attributeName === null) {
        continue
      }
      const target = record.target as Element
      const name = record.attributeName
      const change: AttributeChange = { target, name, oldValue: record.oldValue, value: null }
      const previous = last.get(target)?.get(name)
      if (previous) {
        previous.value = record.oldValue
      }
      if (!last.has(target)) {
        last.set(target, new Map())
      }
      last.get(target)!.set(name, change)
      changes.push(change)
    }
    for (const [target, byName] of last) {
      for (const [name, change] of byName) {
        change.value = target.getAttribute(name)
      }
    }
    batches.push({ changes, seen: snapshotNow() })
  }

  const observer = new MutationObserver(handle)
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
  })
  const flush = () => handle(observer.takeRecords())

  const log: Log = {
    batches,
    initial,
    flush,
    stop() {
      flush()
      observer.disconnect()
    },
    lifecycle(id = 'presence') {
      flush()
      const states: Array<string[] | null> = [initial[id]]
      for (const batch of batches) {
        if (!equal(states[states.length - 1], batch.seen[id])) {
          states.push(batch.seen[id])
        }
      }
      return states
    },
    changesOf(name, id = 'presence') {
      flush()
      const result: Array<{
        batch: number
        kind: 'added' | 'removed'
        change: AttributeChange
      }> = []
      batches.forEach((batch, index) => {
        for (const change of batch.changes) {
          if (change.name !== name || change.target.getAttribute('data-testid') !== id) {
            continue
          }
          if (change.oldValue === null && change.value !== null) {
            result.push({ batch: index, kind: 'added', change })
          } else if (change.oldValue !== null && change.value === null) {
            result.push({ batch: index, kind: 'removed', change })
          }
        }
      })
      return result
    },
  }
  onTestFinished(() => observer.disconnect())
  return log
}

/**
 * The state of an element at the start of every animation frame, until stopped: a frame that shows
 * the element in the document without `data-ending-style` after its exit began is the flash row 10
 * rules out.
 */
export function sampleFrames(id = 'presence') {
  const samples: Array<string[] | null> = []
  let running = true
  const loop = () => {
    if (!running) {
      return
    }
    samples.push(stateOf(id))
    requestAnimationFrame(loop)
  }
  loop()
  const stop = () => {
    running = false
  }
  onTestFinished(stop)
  return { samples, stop }
}

/** Adds a stylesheet for the test. */
export function addStyles(css: string) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  onTestFinished(() => style.remove())
}

/** Row 7's contract: a transition on the starting and ending styles. */
export const transitionCss = (milliseconds: number) =>
  `.fade { transition: opacity ${milliseconds}ms linear; }
   .fade[data-starting-style], .fade[data-ending-style] { opacity: 0; }`

/** Row 7's contract: keyframes on `data-open` and `data-closed`. */
export const keyframesCss = (milliseconds: number) =>
  `@keyframes presence-in { from { opacity: 0; } to { opacity: 1; } }
   @keyframes presence-out { from { opacity: 1; } to { opacity: 0; } }
   .kf[data-open] { animation: presence-in ${milliseconds}ms linear; }
   .kf[data-closed] { animation: presence-out ${milliseconds}ms linear forwards; }`

export interface SceneProps {
  present: boolean
  keepMounted?: boolean
  onPresentChangeComplete?: (present: boolean) => void
  className?: string | ((state: any) => string)
  style?: Record<string, string> | ((state: any) => Record<string, string>)
  render?: unknown
  /** An input inside the part, for the state `keepMounted` keeps. */
  withInput?: boolean
  /** A `display: none` ancestor around the part. */
  hiddenAncestor?: boolean
  id?: string
  lang?: string
}

/** A Presence holding a text and a button, next to a button of the page that is not in it. */
export function Scene(props: SceneProps) {
  const { withInput, hiddenAncestor, ...rest } = props
  const part = (
    <Presence data-testid="presence" {...rest}>
      Saved.
      <button type="button" data-testid="inner-button">
        Dismiss
      </button>
      {withInput ? <input data-testid="input" /> : null}
    </Presence>
  )
  return (
    <div data-testid="scene">
      <button type="button" data-testid="outside-button">
        Show
      </button>
      {hiddenAncestor ? <div style={{ display: 'none' }}>{part}</div> : part}
    </div>
  )
}

/** A Presence that a button of the page toggles, for what happens after the first render. */
export function Toggled({ initial = true }: { initial?: boolean }) {
  const [present, setPresent] = React.useState(initial)
  return (
    <div data-testid="scene">
      <button type="button" data-testid="toggle" onClick={() => setPresent(!present)}>
        Toggle
      </button>
      <Presence data-testid="presence" present={present}>
        Saved.
      </Presence>
    </div>
  )
}

export interface NestedProps {
  present: boolean
  innerPresent?: boolean
  onOuterComplete?: (present: boolean) => void
  onInnerComplete?: (present: boolean) => void
}

/** A Presence inside a Presence. */
export function Nested(props: NestedProps) {
  const { present, innerPresent = true, onOuterComplete, onInnerComplete } = props
  return (
    <div data-testid="scene">
      <Presence data-testid="outer" present={present} onPresentChangeComplete={onOuterComplete}>
        <Presence
          data-testid="inner"
          present={innerPresent}
          onPresentChangeComplete={onInnerComplete}
        >
          Inner
        </Presence>
      </Presence>
    </div>
  )
}

/** The tag, attributes and children of an element, without the framework's comment anchors. */
export function snapshot(element: Element): unknown {
  return {
    tag: element.tagName,
    attributes: renderedAttributeNames(element)
      .toSorted()
      .map((name) => [name, element.getAttribute(name)]),
    children: Array.from(element.children).map(snapshot),
    text: element.children.length === 0 ? element.textContent : null,
  }
}
