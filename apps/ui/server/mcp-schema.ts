import type { StandardJSONSchemaV1, StandardSchemaV1 } from 'hamur/server'

type Issue = { message: string; path?: PropertyKey[] }
type Check<T> = (value: Record<string, unknown>) => { value: T } | { issues: Issue[] }

/** A tool's input: an object schema with its validator; the site has no schema library. */
export function schema<T>(
  properties: Record<string, Record<string, unknown>>,
  required: string[],
  check: Check<T>,
): StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T> {
  const jsonSchema = { type: 'object', properties, ...(required.length ? { required } : {}) }
  return {
    '~standard': {
      version: 1,
      vendor: 'ui-site',
      validate: (value: unknown) =>
        typeof value === 'object' && value !== null && !Array.isArray(value)
          ? check(value as Record<string, unknown>)
          : { issues: [{ message: 'Expected an object' }] },
      jsonSchema: { input: () => jsonSchema, output: () => jsonSchema },
    },
  } as StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T>
}

/** The text of `name`, or an issue when it is not a string that is not empty. */
export function text(given: Record<string, unknown>, name: string): string | Issue {
  const value = given[name]
  return typeof value === 'string' && value.trim() !== '' ? value : { message: 'Expected a text that is not empty', path: [name] }
}

export const isIssue = (value: unknown): value is Issue => typeof value === 'object' && value !== null && 'message' in value
