import { Component, reflectComponentType } from '@angular/core'
import type { Type } from '@angular/core'

/**
 * An application root (`app-root`) that renders the Angular example, built the same way on the
 * server and in the browser so hydration sees one component tree.
 */
export function angularRoot(example: Type<unknown>): Type<unknown> {
  const { selector } = reflectComponentType(example)!
  // An Angular component class: the decorator gives it its template.
  // eslint-disable-next-line typescript/no-extraneous-class
  class Root {}
  return Component({
    selector: 'app-root',
    imports: [example],
    template: `<${selector}></${selector}>`,
  })(Root) as Type<unknown>
}
