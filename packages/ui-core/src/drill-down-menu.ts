/**
 * The pure decisions of DrillDownMenu: the path of open levels, where a level sits for a path, the
 * direction of a change, the keys, the texts and the development warnings. Nothing here reads the DOM,
 * so a server renders any depth as the client does.
 */

import type { ChangeEventDetails, REASONS } from './events'
import { VERTICAL_LIST_KEYS, isListKey } from './list-keys'

/** The values of the open levels below the root, the last one shown; empty at the root. */
export type DrillDownMenuPath = readonly string[]

export type DrillDownMenuPosition = 'active' | 'behind' | 'ahead'
export type DrillDownMenuActivationDirection = 'forward' | 'backward' | 'none'

export type DrillDownMenuPathChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.closePress
  | typeof REASONS.escapeKey
  | typeof REASONS.keyboard
export type DrillDownMenuPathChangeEventDetails = ChangeEventDetails<DrillDownMenuPathChangeReason>

export const DRILL_DOWN_MENU_DEFAULTS = {
  path: [] as DrillDownMenuPath,
  navigationKeys: true,
}

/** The custom property on the Viewport: the active level's height, once measured. */
export const DRILL_DOWN_MENU_HEIGHT = '--drill-down-menu-height'

export interface DrillDownMenuLabels {
  /** The name of a Back button with no text of its own. */
  back: string
}

export const DEFAULT_DRILL_DOWN_MENU_LABELS: DrillDownMenuLabels = { back: 'Back' }

export function getDrillDownMenuLabels(
  labels: Partial<DrillDownMenuLabels> | undefined,
): DrillDownMenuLabels {
  return { back: labels?.back ?? DEFAULT_DRILL_DOWN_MENU_LABELS.back }
}

/** The value of the level a path shows, `undefined` for the root. */
export const getDrillDownMenuActive = (path: DrillDownMenuPath): string | undefined =>
  path[path.length - 1]

export const isSameDrillDownMenuPath = (a: DrillDownMenuPath, b: DrillDownMenuPath) =>
  a.length === b.length && a.every((value, index) => value === b[index])

/**
 * The path after a Trigger of the level `from` (`undefined`: the root) opened `value`: the levels past
 * `from` are dropped. A value that is already open is gone back to, so no level is open twice.
 */
export function pushDrillDownMenuPath(
  path: DrillDownMenuPath,
  from: string | undefined,
  value: string,
): string[] {
  const base = path.slice(0, from === undefined ? 0 : path.lastIndexOf(from) + 1)
  const open = base.lastIndexOf(value)
  return open < 0 ? [...base, value] : base.slice(0, open + 1)
}

/** The path one level up. */
export const popDrillDownMenuPath = (path: DrillDownMenuPath): string[] => path.slice(0, -1)

/** The path with the level `value` and those past it closed; the same levels when it is not open. */
export function truncateDrillDownMenuPath(path: DrillDownMenuPath, value: string): string[] {
  const index = path.lastIndexOf(value)
  return index < 0 ? path.slice() : path.slice(0, index)
}

/** Where a level sits: shown, an earlier level of the path (the root too), or not in the path. */
export function getDrillDownMenuPosition(
  path: DrillDownMenuPath,
  value: string | undefined,
): DrillDownMenuPosition {
  if (value === getDrillDownMenuActive(path)) return 'active'
  return value === undefined || path.includes(value) ? 'behind' : 'ahead'
}

/**
 * The way a change of path slides: `backward` when the level it shows was behind, `forward` when it was
 * ahead (a jump to another branch too), `none` when the same level stays.
 */
export function getDrillDownMenuDirection(
  previous: DrillDownMenuPath,
  path: DrillDownMenuPath,
): DrillDownMenuActivationDirection {
  const position = getDrillDownMenuPosition(previous, getDrillDownMenuActive(path))
  return position === 'active' ? 'none' : position === 'behind' ? 'backward' : 'forward'
}

/**
 * The value of the level a change went back from, whose Trigger takes focus: the first level it closed.
 * `undefined` when the change is not a way back up the same path.
 */
export function getDrillDownMenuLeft(
  previous: DrillDownMenuPath,
  path: DrillDownMenuPath,
): string | undefined {
  return path.length < previous.length && path.every((value, index) => value === previous[index])
    ? previous[path.length]
    : undefined
}

export interface DrillDownMenuKeyInput {
  key: string
  /** Whether Alt, Control, Meta or Shift is down. */
  modified: boolean
  /** Whether an input method is composing. */
  composing: boolean
  /** Whether the key is typed in a text field. */
  editable: boolean
  /** Whether focus is on a Trigger. */
  trigger: boolean
  rtl: boolean
  depth: number
  navigationKeys: boolean
}

/** `open` the focused Trigger's level, go `back` by an arrow, `escape` one level, or `move` focus. */
export type DrillDownMenuKeyAction = 'open' | 'back' | 'escape' | 'move' | null

export function getDrillDownMenuKeyAction(input: DrillDownMenuKeyInput): DrillDownMenuKeyAction {
  const { key, depth, rtl } = input
  if (input.modified || input.composing) return null
  if (key === 'Escape') return depth > 0 ? 'escape' : null
  if (!input.navigationKeys || input.editable) return null
  if (key === (rtl ? 'ArrowLeft' : 'ArrowRight')) return input.trigger ? 'open' : null
  if (key === (rtl ? 'ArrowRight' : 'ArrowLeft')) return depth > 0 ? 'back' : null
  return isListKey(key, VERTICAL_LIST_KEYS) ? 'move' : null
}

export interface DrillDownMenuLevelFacts {
  value: string | undefined
  /** Whether it is rendered inside another level of the same Root. */
  nested: boolean
  /** Whether it has a Back. */
  back: boolean
  /** Whether it renders no content: the app adds it once the level opens. */
  empty: boolean
}

export interface DrillDownMenuFacts {
  path: DrillDownMenuPath
  levels: readonly DrillDownMenuLevelFacts[]
  /** The values of the Triggers. */
  triggers: readonly string[]
}

export const DRILL_DOWN_MENU_ROOTS_WARNING =
  'DrillDownMenu: more than one Level has no `value`, so several levels are the root and are shown ' +
  'together. Give every Level but the first a `value`.'

export const DRILL_DOWN_MENU_NESTED_WARNING =
  'DrillDownMenu: a Level is rendered inside another Level, so it is inert whenever the outer one is ' +
  'and cannot be used once it opens. Render the Levels next to each other in the Viewport.'

export const getDrillDownMenuDuplicateWarning = (value: string) =>
  `DrillDownMenu: more than one Level has the value "${value}", so they are shown together. ` +
  'Give each Level a value of its own.'

export const getDrillDownMenuPathWarning = (value: string) =>
  `DrillDownMenu: the path has "${value}", but no Level has that value, so the menu shows no level ` +
  'when it is the last one. Render a Level with that value, or leave it out of the path.'

export const getDrillDownMenuRepeatWarning = (value: string) =>
  `DrillDownMenu: the path has "${value}" more than once, so going back shows the same level again. ` +
  'Give each level once, in the order it was opened.'

export const getDrillDownMenuTriggerWarning = (value: string) =>
  `DrillDownMenu: a Trigger opens "${value}", but no Level has that value, so pressing it shows an ` +
  'empty menu. Render a Level with that value.'

export const getDrillDownMenuBackWarning = (value: string) =>
  `DrillDownMenu: the Level "${value}" has no Back, so touch and pointer users cannot leave it. ` +
  'Render a <DrillDownMenu.Back> inside it.'

/** The warnings for what a Root renders. */
export function getDrillDownMenuWarnings({ path, levels, triggers }: DrillDownMenuFacts): string[] {
  const warnings: string[] = []
  const values = new Set<string>()
  const duplicates = new Set<string>()
  for (const { value } of levels) {
    if (value === undefined) continue
    if (values.has(value)) duplicates.add(value)
    values.add(value)
  }
  if (levels.filter((level) => level.value === undefined).length > 1) {
    warnings.push(DRILL_DOWN_MENU_ROOTS_WARNING)
  }
  for (const value of duplicates) warnings.push(getDrillDownMenuDuplicateWarning(value))
  if (levels.some((level) => level.nested)) warnings.push(DRILL_DOWN_MENU_NESTED_WARNING)
  for (const value of new Set(path)) {
    if (!values.has(value)) warnings.push(getDrillDownMenuPathWarning(value))
    if (path.indexOf(value) !== path.lastIndexOf(value)) {
      warnings.push(getDrillDownMenuRepeatWarning(value))
    }
  }
  for (const value of new Set(triggers)) {
    if (!values.has(value)) warnings.push(getDrillDownMenuTriggerWarning(value))
  }
  for (const level of levels) {
    if (level.value !== undefined && !level.back && !level.empty) {
      warnings.push(getDrillDownMenuBackWarning(level.value))
    }
  }
  return warnings
}
