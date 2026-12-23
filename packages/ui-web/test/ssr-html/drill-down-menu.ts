import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
  drillDownMenuPrimitive,
  drillDownMenuTags,
} from '@hamur/ui-dom/drill-down-menu'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/drill-down-menu/index'

const ROOT = drillDownMenuPrimitive as unknown as Primitive
const LEVEL = drillDownMenuLevelPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
// A Level's parts are named as the Root's: `<hamur-drill-down-menu-back>`.
const levelNames = (slot: string) => (slot === 'root' ? rootNames('level') : rootNames(slot))

const names = (slot: string) => (slot === 'level' ? levelNames('root') : rootNames(slot))

const tags: Record<string, string> = {
  ...drillDownMenuLevelTags,
  ...drillDownMenuTags,
  level: drillDownMenuLevelTags.root,
}

/** The tree of `drillDownMenuTree`: the root Level, Men and Shoes. */
function drillDownMenu(): WebBuilder {
  return {
    tags,
    nameOf: names,
    authored: [
      ...optionNames(ROOT),
      ...optionNames(LEVEL),
      ...slotPropNames(LEVEL).filter((name) => !name.startsWith('aria-')),
    ],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, rootNames, drillDownMenuTags)
      const levels: ReturnType<typeof serverInstance>[] = []
      const level = (value: string | undefined, rows: string[], back?: string, title?: string) => {
        const own = serverInstance(LEVEL, { menu: instance, ...(value ? { value } : {}) })
        levels.push(own)
        const inLevel = partOf(own, levelNames, drillDownMenuLevelTags)
        const item = (content: string) => inLevel('item', {}, content)
        const list = rows.map((row) => {
          const [kind, target, label] = row.split(':')
          return item(
            kind === 'trigger'
              ? inLevel('trigger', { value: target }, label).replace(
                  /^<[^ >]+/,
                  `$& value="${target}"`,
                )
              : inLevel(
                  'link',
                  target === '#shoes' ? { active: true } : {},
                  label,
                  ` href="${target}"`,
                ),
          )
        })
        return element(
          names('level'),
          drillDownMenuLevelTags.root,
          attributesOf(own, 'root'),
          (back ? inLevel('back', {}, back) : '') +
            (title
              ? inLevel('title', {}, title).replace(
                  /^<[^ >]+/,
                  `$& id="${rootNames('title')}-${levels.length}"`,
                )
              : '') +
            inLevel('list', {}, list.join('')),
          value ? `value="${value}"` : '',
        )
      }
      const html = element(
        names('root'),
        drillDownMenuTags.root,
        attributesOf(instance, 'root'),
        at(
          'viewport',
          {},
          level(undefined, ['trigger:men:Men', 'link:#women:Women']) +
            level('men', ['link:#men:All Men', 'trigger:shoes:Shoes'], 'All departments', 'Men') +
            level('shoes', ['link:#shoes:All Shoes'], 'Men', 'Shoes'),
        ),
        [authoredOf(ROOT, props).attributes, 'aria-label="All departments"']
          .filter(Boolean)
          .join(' '),
      )
      for (const each of levels) each.destroy()
      instance.destroy()
      return html
    },
  }
}

export const drillDownMenuBuilders = (): Record<string, WebBuilder> => ({
  'drill-down-menu': drillDownMenu(),
})
