import {
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
  drillDownMenuPrimitive,
  drillDownMenuTags,
} from '@hamur/ui-dom/drill-down-menu'
import { instanceOf, provideInstance } from '../internals/composite'
import { defineParts } from '../internals/primitive'
import { tagRole } from '../internals/text'

// The root is defined first: a level reads its menu's instance when it upgrades.
const root = defineParts(drillDownMenuPrimitive, drillDownMenuTags, {
  parts: {
    root: {
      ...tagRole('navigation'),
      bind: (_, instance, { host }) => provideInstance(host, instance),
    },
  },
})
// Each Level is an instance of its own; its parts are named as the Root's.
const level = defineParts(drillDownMenuLevelPrimitive, drillDownMenuLevelTags, {
  names: { root: 'hamur-drill-down-menu-level', parts: 'hamur-drill-down-menu' },
  parts: {
    root: { options: (host) => ({ menu: instanceOf(host, 'drill-down-menu') }) },
    title: { attrs: (attrs) => ({ role: 'heading', 'aria-level': '2', ...attrs }) },
    list: tagRole('list'),
    item: tagRole('listitem'),
    // `value` is a slot prop, which no attribute holds by itself.
    trigger: {
      options: (host) => ({
        value: (host as { value?: string }).value ?? host.getAttribute('value') ?? undefined,
      }),
    },
  },
})

/**
 * A multi-level list of links shown one level at a time: `<hamur-drill-down-menu>` and its parts.
 * A Link wraps your `<a>`, a Back and a Trigger your `<button>`.
 */
export const DrillDownMenu: Record<
  'Root' | 'Viewport' | 'Level' | 'Back' | 'Title' | 'List' | 'Item' | 'Link' | 'Trigger',
  { new (): HTMLElement; prototype: HTMLElement }
> = {
  Root: root.Root,
  Viewport: root.Viewport,
  Level: level.Root,
  Back: level.Back,
  Title: level.Title,
  List: level.List,
  Item: level.Item,
  Link: level.Link,
  Trigger: level.Trigger,
}
