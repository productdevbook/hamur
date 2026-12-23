import { failed, FRAMEWORKS, runSsrHtmlAll } from './ssr-html'
import { enumerateStates, stateSpaces } from './ssr-html-states'

/** Components whose complete state spaces are checked on each UI change. */
export const components = [
  'angle-slider',
  'animated-image',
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
  'link-card',
  'list-detail',
  'live-announcer',
  'loading-overlay',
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
  'swipe-actions',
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
  'zoomable-view',
]

export const ungated = {
  accordion: 'Web rewrites hidden on item-panel',
  'agent-avatar': 'Full adapter comparison pending',
  'alert-dialog': 'Web rewrites hidden on backdrop',
  autocomplete: 'Full adapter comparison pending',
  calendar: 'Full adapter comparison pending',
  cascader: 'Full adapter comparison pending',
  checkbox: 'Full adapter comparison pending',
  collapsible: 'Web rewrites hidden on panel',
  'color-picker': 'Full adapter comparison pending',
  combobox: 'Full adapter comparison pending',
  'context-menu': 'Web rewrites hidden on positioner',
  'data-table': 'Web rewrites select-all checkbox state',
  'date-field': 'Full adapter comparison pending',
  'date-picker': 'Full adapter comparison pending',
  'date-range-picker': 'Full adapter comparison pending',
  'date-time-field': 'Full adapter comparison pending',
  dialog: 'Web rewrites hidden on backdrop',
  drawer: 'Web rewrites hidden on backdrop',
  editable: 'Web rewrites hidden on preview',
  'emoji-picker': 'Web rewrites style on list',
  'file-upload': 'Full adapter comparison pending',
  'floating-panel': 'Web rewrites hidden on body',
  'grid-list': 'Full adapter comparison pending',
  'image-cropper': 'Full adapter comparison pending',
  'infinite-scroll': 'Full adapter comparison pending',
  input: 'Web rewrites value on input',
  'json-tree-view': 'Server HTML differs between adapters',
  lightbox: 'Web rewrites data-popup-open on button',
  listbox: 'Full adapter comparison pending',
  log: 'Web rewrites style on viewport',
  'mention-input': 'Full adapter comparison pending',
  menu: 'Web rewrites hidden on positioner',
  menubar: 'Web rewrites menu positioner attributes',
  'month-calendar': 'Full adapter comparison pending',
  'month-field': 'Full adapter comparison pending',
  'month-picker': 'Full adapter comparison pending',
  'month-range-calendar': 'Full adapter comparison pending',
  'month-range-picker': 'Full adapter comparison pending',
  'navigation-menu': 'Web rewrites hidden on content',
  'overflow-list': 'Web rewrites item attributes',
  popconfirm: 'Web rewrites hidden on positioner',
  popover: 'Web rewrites hidden on positioner',
  'preview-card': 'Web rewrites hidden on positioner',
  'range-calendar': 'Full adapter comparison pending',
  scheduler: 'Full adapter comparison pending',
  'segment-group': 'Full adapter comparison pending',
  select: 'Full adapter comparison pending',
  sidebar: 'Full adapter comparison pending',
  slider: 'Full adapter comparison pending',
  'sortable-list': 'Full adapter comparison pending',
  spotlight: 'Web rewrites hidden on backdrop',
  stepper: 'Full adapter comparison pending',
  'tag-group': 'Full adapter comparison pending',
  'tags-input': 'Full adapter comparison pending',
  'time-field': 'Full adapter comparison pending',
  'time-picker': 'Full adapter comparison pending',
  'time-range-picker': 'Full adapter comparison pending',
  tooltip: 'Web rewrites hidden on positioner',
  tour: 'Web rewrites hidden on positioner',
  'transfer-list': 'Full adapter comparison pending',
  tree: 'Full adapter comparison pending',
  'tree-select': 'Full adapter comparison pending',
  virtualizer: 'Full adapter comparison pending',
  'week-calendar': 'Full adapter comparison pending',
  'week-picker': 'Full adapter comparison pending',
  'year-calendar': 'Full adapter comparison pending',
  'year-field': 'Full adapter comparison pending',
  'year-picker': 'Full adapter comparison pending',
  'year-range-calendar': 'Full adapter comparison pending',
  'year-range-picker': 'Full adapter comparison pending',
}

function stateCount(id: string) {
  if (!stateSpaces[id]) throw new Error(`Unknown SSR component: ${id}`)
  const states = enumerateStates(stateSpaces[id])
  if (!states.length || new Set(states.map((state) => state.name)).size !== states.length) {
    throw new Error(`Missing or duplicate SSR states for ${id}`)
  }
  return states.length
}

/** Keep a component together so stale divergences are checked against all its states. */
export function shard(ids: string[], index: number, count: number, sizeOf = stateCount) {
  if (
    !Number.isInteger(count) ||
    !Number.isInteger(index) ||
    count > ids.length ||
    index < 0 ||
    index >= count
  ) {
    throw new Error(
      `Invalid SSR shard index ${index} for ${count} shards and ${ids.length} components`,
    )
  }
  const jobs = ids.map((id) => ({ id, size: sizeOf(id) }))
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
  console.log(`${Object.keys(ungated).length} components outside the SSR pull request gate`)
  console.log(`SSR shard ${index} of ${count} (zero-based): ${ids.join(', ')}`)
  const results = runSsrHtmlAll(ids)
  for (const result of results) {
    const expected = stateSpaces[result.id].frameworks ?? FRAMEWORKS
    if (expected.length < 2 || expected.some((name) => !result.frameworks.includes(name))) {
      throw new Error(`${result.id}: incomplete SSR coverage, expected ${expected.join(', ')}`)
    }
    if (failed(result)) console.error(result.lines.join('\n'))
    else
      console.log(`${result.id}: ${result.total} states passed (${result.frameworks.join(', ')})`)
  }
  process.exitCode = results.some(failed) ? 1 : 0
}
