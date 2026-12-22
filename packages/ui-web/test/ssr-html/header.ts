import { HEADER_CSS } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  headerPrimitive,
  headerRowPrimitive,
  headerRowTags,
  headerTags,
} from '@hamur/ui-dom/header'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/header/index'

const ROOT = headerPrimitive as unknown as Primitive
const ROW = headerRowPrimitive as unknown as Primitive
const names = (slot: string) =>
  slot === 'row' ? nameOf(ROW.name)('root') : nameOf(ROOT.name)(slot)

/** The tree of `headerTree`: a static, a sticky and a hide Row. */
function header(): WebBuilder {
  return {
    tags: { root: headerTags.root, row: headerRowTags.root },
    nameOf: names,
    authored: [...optionNames(ROOT), ...optionNames(ROW)],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const row = (text: string, own: Record<string, unknown> = {}) => {
        const each = serverInstance(ROW, own)
        const html = element(
          names('row'),
          headerRowTags.root,
          attributesOf(each, 'root'),
          text,
          authoredOf(ROW, own).attributes,
        )
        each.destroy()
        return html
      }
      const html = element(
        names('root'),
        headerTags.root,
        attributesOf(instance, 'root'),
        row('Free shipping', { scrollPolicy: 'static' }) +
          row('Shop') +
          row('Departments', { scrollPolicy: 'hide' }),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return `<style>${HEADER_CSS}</style>${html}`
    },
  }
}

export const headerBuilders = (): Record<string, WebBuilder> => ({
  header: header(),
})
