import * as compiler from '@angular/compiler'
import { bootstrapApplication } from '@angular/platform-browser'
import { provideServerRendering, renderApplication } from '@angular/platform-server'
import { Root } from './angular.ts'

// The Angular libraries ship partly compiled, and `@angular/compiler` declares no side effects,
// so a bare import of it would be dropped.
if (!compiler.VERSION) throw new Error('no Angular compiler')

const html = await renderApplication(
  (context) => bootstrapApplication(Root, { providers: [provideServerRendering()] }, context),
  { document: '<!doctype html><html><head></head><body><app-root></app-root></body></html>' },
)

export default html.slice(
  html.indexOf('>', html.indexOf('<app-root')) + 1,
  html.lastIndexOf('</app-root>'),
)
