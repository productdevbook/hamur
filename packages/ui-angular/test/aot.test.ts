// @vitest-environment node
/**
 * The arrays of parts (`imports: [Autocomplete]`) must compile ahead of time. The compiler imports
 * every directive of an array from the module the array came from, so a directive the entry point
 * does not export leaves the component uncompiled: an application built without the JIT compiler
 * fails at runtime with "JIT compiler unavailable" (BN-269).
 */
import { NgtscProgram, createCompilerHost, readConfiguration } from '@angular/compiler-cli'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const DIR = dirname(fileURLToPath(import.meta.url))
const SRC = resolve(DIR, '../src')

/** Every `export const X = [` of a component entry point. */
const arrays = readdirSync(SRC)
  .filter((entry) => statSync(resolve(SRC, entry)).isDirectory())
  .flatMap((entry) => {
    let text = ''
    try {
      text = readFileSync(resolve(SRC, entry, 'index.ts'), 'utf8')
      if (existsSync(resolve(SRC, entry, 'base.ts'))) {
        text += readFileSync(resolve(SRC, entry, 'base.ts'), 'utf8')
      }
    } catch {
      return []
    }
    return [...text.matchAll(/export const (\w+) = \[/g)].map((m) => ({ entry, name: m[1] }))
  })

describe('arrays of parts', () => {
  it('finds the arrays', () => {
    expect(arrays.map((a) => a.name)).toEqual(
      expect.arrayContaining(['Autocomplete', 'Combobox', 'ContextMenu', 'Menu']),
    )
  })

  it.each(arrays)('every part of $name is exported from $entry', async ({ entry, name }) => {
    const mod: Record<string, unknown> = await import(`../src/${entry}/index.ts`)
    const parts = mod[name] as readonly unknown[]
    const exported = new Set(Object.values(mod))
    const missing = parts.filter((part) => !exported.has(part)).map((part: any) => part.name)
    expect(missing).toEqual([])
  })
})

/** Compiles a component per case with ngtsc and returns the diagnostics and the emitted code. */
function compile(source: string) {
  const file = resolve(DIR, '__aot_probe__.ts')
  const { options } = readConfiguration(resolve(DIR, '../tsconfig.json'))
  const compilerOptions = { ...options, noEmit: false, outDir: resolve(DIR, '__aot_out__') }
  const host = createCompilerHost({ options: compilerOptions })
  const readFile = host.readFile.bind(host)
  const fileExists = host.fileExists.bind(host)
  const getSourceFile = host.getSourceFile.bind(host)
  host.fileExists = (f) => f === file || fileExists(f)
  host.readFile = (f) => (f === file ? source : readFile(f))
  host.getSourceFile = (f, lang, ...rest) =>
    f === file ? ts.createSourceFile(f, source, lang, true) : getSourceFile(f, lang, ...rest)
  let output = ''
  host.writeFile = (name, text) => {
    if (name.endsWith('__aot_probe__.js')) output = text
  }
  const program = new NgtscProgram([file], compilerOptions, host)
  const diagnostics = [
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ].map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
  program.emit()
  return { diagnostics, output }
}

describe('ahead-of-time compilation', () => {
  // Each template uses a part the array takes from another component's folder.
  const cases = [
    {
      name: 'Autocomplete',
      source: `import { Component } from '@angular/core'
import { Autocomplete } from '@hamur/ui-angular/autocomplete'
@Component({
  selector: 'aot-autocomplete',
  imports: [Autocomplete],
  template: '<ng-container hamurAutocompleteRoot><input hamurAutocompleteInput /></ng-container>',
})
export class Probe {}`,
    },
    {
      name: 'ContextMenu',
      source: `import { Component } from '@angular/core'
import { ContextMenu } from '@hamur/ui-angular/context-menu'
@Component({
  selector: 'aot-context-menu',
  imports: [ContextMenu],
  template:
    '<ng-container hamurContextMenuRoot><div hamurContextMenuTrigger></div>' +
    '<ng-template hamurMenuPortal><div hamurMenuPositioner><div hamurMenuPopup>' +
    '<div hamurMenuItem>Item</div></div></div></ng-template></ng-container>',
})
export class Probe {}`,
    },
  ]

  it.each(cases)(
    '$name compiles a component that imports it',
    ({ source }) => {
      const { diagnostics, output } = compile(source)
      expect(diagnostics).toEqual([])
      expect(output).toContain('ɵɵdefineComponent')
    },
    60_000,
  )
})
