import { failed, FRAMEWORKS, runSsrHtmlAll } from './ssr-html'
import { enumerateStates, stateSpaces } from './ssr-html-states'

/** Components whose complete state spaces are checked on each UI change. */
export const components = [
  'angle-slider',
  'avatar',
  'bottom-navigation',
  'breadcrumb',
  'button',
  'calendar-heatmap',
  'carousel',
  'checkbox-group',
  'clipboard',
  'color-swatch',
  'color-swatch-picker',
  'composite',
  'csp-provider',
  'currency-input',
  'direction-provider',
  'field',
  'fieldset',
  'focus-trap',
  'form',
  'header',
  'image-compare',
  'live-announcer',
  'marquee',
  'masked-input',
  'media-player',
  'meter',
  'meter-group',
  'number-field',
  'otp-field',
  'pagination',
  'password-input',
  'phone-input',
  'presence',
  'progress',
  'progress-group',
  'prompt-input',
  'qr-code',
  'radio',
  'radio-group',
  'rating',
  'rating-display',
  'scroll-area',
  'search-field',
  'separator',
  'signature-pad',
  'skip-nav-link',
  'splitter',
  'sticky',
  'switch',
  'tabs',
  'textarea-autosize',
  'timer',
  'toast',
  'toggle',
  'toggle-group',
  'toolbar',
  'treegrid',
  'visually-hidden',
]

/** Keep a component together so stale divergences are checked against all its states. */
export function shard(ids: string[], index: number, count: number) {
  if (
    !Number.isInteger(count) ||
    !Number.isInteger(index) ||
    count > ids.length ||
    index < 0 ||
    index >= count
  ) {
    throw new Error(`Invalid SSR shard index ${index} for ${count} shards and ${ids.length} components`)
  }
  const jobs = ids.map((id) => {
    if (!stateSpaces[id]) throw new Error(`Unknown SSR component: ${id}`)
    const states = enumerateStates(stateSpaces[id])
    if (!states.length || new Set(states.map((state) => state.name)).size !== states.length) {
      throw new Error(`Missing or duplicate SSR states for ${id}`)
    }
    return { id, size: states.length }
  })
  const groups = Array.from({ length: count }, () => ({ ids: [] as string[], size: 0 }))
  for (const { id, size } of jobs.sort((a, b) => b.size - a.size)) {
    const group = groups.reduce((a, b) => (a.size <= b.size ? a : b))
    group.ids.push(id)
    group.size += size
  }
  return groups[index].ids
}

if (import.meta.main) {
  const [index, count, scope, extra] = process.argv.slice(2)
  if (!index || !count || (scope !== undefined && scope !== '--all') || extra !== undefined) {
    throw new Error('Usage: bun scripts/ui/ssr-html/ci.ts <zero-based index> <count> [--all]')
  }
  const ids = shard(scope ? Object.keys(stateSpaces) : components, Number(index), Number(count))
  console.log(`SSR shard ${index} of ${count} (zero-based): ${ids.join(', ')}`)
  const results = runSsrHtmlAll(ids)
  for (const result of results) {
    const expected = stateSpaces[result.id].frameworks ?? FRAMEWORKS
    if (expected.length < 2 || expected.some((name) => !result.frameworks.includes(name))) {
      throw new Error(`${result.id}: incomplete SSR coverage, expected ${expected.join(', ')}`)
    }
    if (failed(result)) console.error(result.lines.join('\n'))
    else console.log(`${result.id}: ${result.total} states passed (${result.frameworks.join(', ')})`)
  }
  process.exitCode = results.some(failed) ? 1 : 0
}
