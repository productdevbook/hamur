import { children, manifest } from '../../../packages/ui-core/src/agent/manifest'
import type { Policy, Schema } from '../../../packages/ui-core/src/agent/actions'

function type(schema: Schema): string {
  if (schema.anyOf) return schema.anyOf.map(type).join(' | ')
  if (schema.enum) return schema.enum.join(' | ')
  if (schema.items) return 'Array<' + type(schema.items) + '>'
  if (schema.properties)
    return (
      '{ ' +
      (Object.entries(schema.properties)
        .map(([k, v]) => k + ': ' + type(v))
        .join(', ') || '[id]: number') +
      ' }'
    )
  return String(schema.type)
}
function describe(p: Policy) {
  return [
    ...p.actions.map(
      (action) =>
        action.name +
        '(' +
        Object.entries(action.params)
          .map(([k, v]) => k + (action.optional?.includes(k) ? '?' : '') + ': ' + type(v))
          .join(', ') +
        ')',
    ),
    ...p.press.map((slot) => 'press ' + slot),
    p.reason,
    p.person,
  ]
    .filter(Boolean)
    .join(' · ')
}
export function agentRows() {
  const rows: Record<string, string> = {}
  for (const id of Object.keys(manifest).sort()) {
    const policy = manifest[id as keyof typeof manifest]
    const parts = Object.entries(children).filter(
      ([name, p]) => name.startsWith(id + '-') && p.actions.length,
    )
    rows[id] = [
      describe(policy),
      ...parts.map(([name, p]) => name.slice(id.length + 1) + ' → ' + describe(p)),
    ].join(' · ')
  }
  return rows
}
