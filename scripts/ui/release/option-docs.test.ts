/** Check that measurements and the shipped package omit only static option descriptions. */
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import * as ts from 'typescript'
import { buttonPrimitive } from '../../../packages/ui-core/src/button'
import { optionDocs, stripOptionDocs } from './option-docs'

test('removes constant descriptions from option configurations', () => {
  const cases = [
    "'plain'",
    "'line one\\nline two'",
    "'first ' + ('second' + ' third')",
    '`a template\nwith two lines`',
    '`constant ${"text"}`',
  ]
  for (const value of cases) {
    expect(stripOptionDocs(`/* @__PURE__ */ opt.value<string>({doc: ${value},default: 'x'})`))
      .toBe("/* @__PURE__ */ opt.value<string>({default: 'x'})")
  }
  expect(stripOptionDocs("opt.number({doc: 'only'})")).toBe('opt.number({})')
  expect(stripOptionDocs("opt.enum(['x'], {default:'x','doc':'last',})"))
    .toBe("opt.enum(['x'], {default:'x',})")
  expect(stripOptionDocs("opt.string({doc:'first' /* keep */,required:true})"))
    .toBe('opt.string({ /* keep */required:true})')
  expect(stripOptionDocs("opt.value(flag ? {doc:'yes'} : {doc:'no'})"))
    .toBe('opt.value(flag ? {} : {})')
})

test('keeps other data, runtime expressions and declarations', () => {
  const code = [
    "const x = {doc:'record'}",
    "other.value({doc:'record'})",
    "opt.value({default:{doc:'record'},schema:{description:'agent'}})",
    "opt.value({doc:'prefix' + read()})",
    'opt.value({doc:`value ${read()}`})',
    'opt.string({doc})',
  ].join('\n')
  expect(stripOptionDocs(code)).toBe(code)
  for (const id of ['/ui-core/src/options.d.ts', '/app/src/example.ts'])
    expect(optionDocs.transform("opt.value({doc:'keep'})", id)).toBeUndefined()
})

test('the built core keeps option names, kinds, defaults and declarations', async () => {
  const cwd = resolve(import.meta.dirname, '../../../packages/ui-core')
  const temp = mkdtempSync(join(cwd, '.option-docs-'))
  try {
    const result = spawnSync('bunx', ['tsdown', '--out-dir', temp], { cwd, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(result.stdout + result.stderr)
    const { buttonPrimitive: built } = await import(join(temp, 'button.js'))
    const options = buttonPrimitive.options
    expect(Object.keys(built.options)).toEqual(Object.keys(options))
    for (const [name, descriptor] of Object.entries(options)) {
      expect(descriptor.doc).toBeString()
      expect(built.options[name]).not.toHaveProperty('doc')
      expect(built.options[name].kind).toBe(descriptor.kind)
      expect(built.options[name].default).toBe(descriptor.default)
    }
    for (const file of readdirSync(temp, { recursive: true }) as string[]) {
      if (file.endsWith('.js')) expect(readFileSync(join(temp, file), 'utf8')).not.toContain('doc:')
    }
    const check = join(temp, 'check.ts')
    writeFileSync(check, `
      import { buttonPrimitive as built } from './button.js'
      import { buttonPrimitive as source } from '../src/button'
      const a: typeof built.options = source.options
      const b: typeof source.options = built.options
    `)
    const program = ts.createProgram([check], {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ESNext,
      strict: true,
      noEmit: true,
    })
    expect(program.getSemanticDiagnostics(program.getSourceFile(check)).map((d) => d.messageText)).toEqual([])
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
