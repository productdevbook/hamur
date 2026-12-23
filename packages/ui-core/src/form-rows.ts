import { attachedForms, errorFollowers } from './form'
import type { FormErrors } from './form'

type Rename = (name: string) => string | null

/** Rows whose places are in the names of their fields, as they were when they were followed. */
export interface FollowedRows {
  readonly prefix: string
  /** How a name of then changed since: `null` for a row that left; no function when none changed. */
  getRename(): Rename | null
}

/** A list of rows inside a form, which can be followed from any moment on. */
export interface FormRows {
  follow(): FollowedRows
}

type Followed = Map<FormRows, FollowedRows>

interface Move {
  from: FormErrors
  to: FormErrors
  followed: Followed
}

const formRows = /* @__PURE__ */ new WeakMap<object, Set<FormRows>>()
const moves = /* @__PURE__ */ new WeakMap<object, Move>()

/** The errors under the names `rename` gives them, less those it gives `null`. */
export function renameErrors<Errors extends Record<string, unknown> | undefined>(
  errors: Errors,
  rename: Rename,
): Errors {
  if (!errors) return errors
  let changed = false
  const next: Record<string, unknown> = {}
  for (const name of Object.keys(errors)) {
    const to = rename(name)
    changed ||= to !== name
    if (to !== null) next[to] = errors[name]
  }
  return changed ? (next as Errors) : errors
}

/** Follows the rows of `form` that `followed` does not have yet. */
function followRows(form: object, followed: Followed = new Map()) {
  for (const rows of formRows.get(form) ?? []) {
    if (!followed.has(rows)) followed.set(rows, rows.follow())
  }
  return followed
}

function getRowsRename(followed: Followed): Rename {
  // Inner rows first: a rename changes one index, and finds it by the outer ones of then.
  const renames = Array.from(followed.values())
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .map((rows) => rows.getRename())
  return (name) =>
    renames.reduce<string | null>((to, rename) => (to !== null && rename ? rename(to) : to), name)
}

/** Registers rows whose fields are in `form`; returns the removal. */
export function trackFormRows(form: HTMLFormElement, rows: FormRows) {
  let all = formRows.get(form)
  if (!all) {
    formRows.set(form, (all = new Set()))
    errorFollowers.set(form, () => {
      const followed = followRows(form)
      return (errors) => renameErrors(errors, getRowsRename(followed))
    })
  }
  all.add(rows)
  return () => {
    all.delete(rows)
  }
}

/** Runs `change`, which changes rows of `form`; the errors of a Form rendered as it follow them. */
export function moveFormRows(form: HTMLFormElement | null | undefined, change: () => void) {
  const api = form && attachedForms.get(form)
  if (!api) {
    change()
    return
  }
  api.moveErrors((errors) => {
    if (!errors) {
      change()
      return errors
    }
    // One render changes nested rows in any order, so each move starts from the errors as given.
    let move = moves.get(form)
    if (move?.to !== errors) {
      move = { from: errors, to: errors, followed: new Map() }
      moves.set(form, move)
      queueMicrotask(() => moves.delete(form))
    }
    followRows(form, move.followed)
    change()
    return (move.to = renameErrors(move.from, getRowsRename(move.followed)))
  })
}
