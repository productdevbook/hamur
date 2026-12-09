import { createComponent, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'

type Template<Context> = string | ((context: Context) => JSX.Element) | undefined | null

/** A header, a cell or a footer of table-core, as `FlexRender` reads it. */
interface Renderable<Context> {
  column: { columnDef: object }
  getContext: () => Context
}

/**
 * Renders a column template (`header`, `cell` or `footer`) with its context: a string as it is, a
 * function as a component (created untracked, so it reads the context in its own JSX).
 */
export function flexRender<Context extends object>(
  template: Template<Context>,
  context: Context,
): JSX.Element {
  if (template == null) {
    return null
  }
  if (typeof template === 'function') {
    return untrack(() => createComponent(template, context))
  }
  return template
}

function render<Context extends object>(
  target: Renderable<Context> | undefined,
  key: 'header' | 'cell' | 'footer',
): JSX.Element {
  if (!target) {
    return null
  }
  const template = (target.column.columnDef as Record<string, unknown>)[key] as Template<Context>
  return flexRender(template, target.getContext())
}

/** The template of a header, a cell or a footer (pass one of them), rendered with its context. */
export function FlexRender<Context extends object>(props: {
  header?: Renderable<Context>
  cell?: Renderable<Context>
  footer?: Renderable<Context>
}): JSX.Element {
  return (
    <>
      {render(props.cell, 'cell') ??
        render(props.header, 'header') ??
        render(props.footer, 'footer')}
    </>
  )
}
