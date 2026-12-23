/** An example of the styled layer for the home page, with its stylesheet (47 KB) once one is shown. */
/// <reference path="../lib/ui-virtual.d.ts" />
import { lazy } from 'react'

let sheet: Promise<void> | undefined

const linked = () =>
  (sheet ??= import('virtual:ui/stylesheet').then(
    ({ default: href }) =>
      new Promise((done) => {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.onload = link.onerror = () => done()
        link.href = href
        document.head.append(link)
      }),
  ))

export const KitMount = lazy(async () => {
  const [{ UiMount }] = await Promise.all([import('../components/UiMount'), linked()])
  return { default: UiMount }
})
