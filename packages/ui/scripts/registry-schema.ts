/**
 * Validates registry JSON against shadcn's `registry-item.json` and `registry.json` schemas, and
 * the Svelte items served for `shadcn-svelte` against its `registry-item.json`, read from the
 * copies under `packages/ui/test/fixtures/schema/` (fetched once, with their URL and date), so no check
 * fetches anything.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv, { type ValidateFunction } from 'ajv'
import Ajv2020 from 'ajv/dist/2020.js'

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '../test/fixtures/schema')

export interface SchemaFixture {
  source: string
  fetched: string
  schema: Record<string, unknown>
}

export function loadSchema(
  name: 'registry-item' | 'registry' | 'shadcn-svelte-registry-item',
): SchemaFixture {
  return JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'))
}

function draft07({ $schema: _, ...schema }: Record<string, unknown>) {
  return schema
}

type Kind = 'item' | 'index' | 'shadcn-svelte-item'

let validators: Record<Kind, ValidateFunction> | undefined

function compile() {
  const item = loadSchema('registry-item')
  const index = loadSchema('registry')
  // shadcn's schemas are used as published, so Ajv's strict mode is off. They name draft-07 as
  // `https://json-schema.org/draft-07/schema#`, which Ajv knows only under `http://`; draft-07 is
  // Ajv's default, so the keyword is dropped instead.
  const ajv = new Ajv({ allErrors: true, strict: false })
  // `registry.json` refers to the item schema by its URL.
  ajv.addSchema(draft07(item.schema), item.source)
  // shadcn-svelte's schema is JSON Schema 2020-12, which needs Ajv's 2020 build.
  const svelte = loadSchema('shadcn-svelte-registry-item')
  const ajv2020 = new Ajv2020({ allErrors: true, strict: false })
  return {
    item: ajv.getSchema(item.source)!,
    index: ajv.compile(draft07(index.schema)),
    'shadcn-svelte-item': ajv2020.compile(svelte.schema),
  }
}

/** The schema errors of `data` as `<path> <message>` lines; empty when it is valid. */
export function schemaErrors(kind: Kind, data: unknown): string[] {
  validators ??= compile()
  const validate = validators[kind]
  return validate(data)
    ? []
    : (validate.errors ?? []).map((error) => `${error.instancePath || '/'} ${error.message}`)
}
