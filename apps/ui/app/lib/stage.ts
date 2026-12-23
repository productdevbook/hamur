/**
 * How an example stands on the stage of its page: its size, and where its popup opens. What an
 * example does is its own; nothing here changes it.
 */
import { elementOf, hasProp, type ComponentData, type Fw } from './data'
import type { PartProps } from './examples'

/** Examples drawn larger than they are, on a window wide enough for it. */
const ZOOM: Record<string, number> = {
  switch: 1.7,
  'data-table': 1.32,
  dialog: 1.15,
  'alert-dialog': 1.15,
  drawer: 1.15,
  menu: 1.15,
  'date-picker': 1.15,
}

/** Popups over the page that open on the stage instead, so the keys under it stay in reach. */
const ON_STAGE = new Set(['dialog', 'alert-dialog', 'drawer'])

/** An option the stage can switch on: the keyboard table has keys that only answer with it. */
const OPTIONS: Record<string, { part: string; prop: string; label: string }> = {
  'data-table': { part: 'Root', prop: 'grid', label: 'Grid mode' },
}

export const zoomOf = (id: string) => ZOOM[id]

/** Whether the example's popup opens beside its trigger: the example stands at the top then. */
export const opensBeside = (data: ComponentData | null) =>
  !!data?.parts.some((part) => part.name === 'Positioner')

export const optionOf = (id: string, fw: string) =>
  // Angular and Web examples take only the props their own markup names.
  fw === 'angular' || fw === 'web' ? undefined : OPTIONS[id]

/**
 * What the stage gives the example's parts besides the page's listeners: each part's name, for the
 * keys (`lib/keys.ts`), and the stage as the container of a popup that opens on it.
 */
export function stagePlan(
  data: ComponentData,
  id: string,
  fw: Fw,
  stage: HTMLElement | null,
  option: boolean,
): Record<string, PartProps> {
  const plan: Record<string, PartProps> = {}
  for (const part of data.parts)
    if (elementOf(part)) plan[part.name] = { 'data-example-part': part.name }
  const give = (name: string, props: PartProps) => {
    plan[name] = { ...plan[name], ...props }
  }
  if (stage && ON_STAGE.has(id)) {
    for (const part of data.parts)
      if (part.props.some((prop) => prop.name === 'container'))
        give(part.name, { container: stage })
    const root = data.parts.find((part) => part.name === 'Root')
    const modal = root?.props.find((prop) => prop.name === 'modal')
    if (modal && hasProp(modal, fw))
      give('Root', { modal: modal.type.includes('trap-focus') ? 'trap-focus' : false })
  }
  const own = optionOf(id, fw)
  if (own && option) give(own.part, { [own.prop]: true })
  return plan
}

/** What a state starts at: a switch the example turns on (`defaultChecked`), else the prop's own default. */
export const initialOf = (source: string, state: { key: string; initial: unknown }) =>
  state.initial === false &&
  new RegExp(`\\bdefault-?${state.key}\\b(?!\\W{1,4}false)`, 'i').test(source)
    ? true
    : state.initial
