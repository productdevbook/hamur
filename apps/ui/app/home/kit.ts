/** An example of the styled layer for the home page, with its stylesheet (47 KB) once one is shown. */
/// <reference path="../lib/ui-virtual.d.ts" />
import { later } from '../lib/later'

let sheet: Promise<void> | undefined

const linked = () =>
  (sheet ??= import('virtual:ui/stylesheet').then(
    ({ default: href }) =>
      new Promise<void>((done, fail) => {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.onload = () => done()
        link.onerror = () => {
          link.remove()
          fail(new Error('The stylesheet did not load'))
        }
        link.href = href
        document.head.append(link)
      }),
  ))

export const KitMount = later(async () => {
  try {
    const [{ UiMount }] = await Promise.all([import('../components/UiMount'), linked()])
    return { default: UiMount }
  } catch (error) {
    sheet = undefined
    throw error
  }
})
