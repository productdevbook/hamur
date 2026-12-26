import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { exportedNames } from '../../apps/ui/app/lib/ui-code.ts'

const libraries = ['react', 'vue', 'svelte', 'solid', 'angular'] as const
const check = process.argv[2]
const item = (fw: string, id: string) =>
  JSON.parse(readFileSync('packages/ui/dist/r/' + fw + '/' + id + '.json', 'utf8'))

if (!check || check === 'chart') {
  const extras: string[] = []
  for (const fw of libraries) {
    const names = exportedNames(item(fw, 'chart').files)
    assert.ok(names.includes('ChartContainer'), fw + ' ' + names)
    for (const name of names) if (/XYContainer/.test(name)) extras.push(fw + ' ' + name)
  }
  assert.deepEqual(extras, [])
}

if (!check || check === 'pagination') {
  for (const fw of libraries) {
    const entry = item(fw, 'pagination')
    assert.ok(exportedNames(entry.files).includes('PaginationController'), fw)
    assert.ok(entry.dependencies.includes('@hamur/ui-' + fw))
  }
}

if (!check || check === 'views') {
  const missing: string[] = []
  for (const fw of libraries) {
    for (const id of ['date-picker', 'date-range-picker']) {
      const files = item(fw, id).files as { content: string }[]
      const text = files.map((f) => f.content).join(' ')
      if (!/<(?:CalendarContent|div\s+uiCalendarContent)\b[^>]*\bviews\b/.test(text))
        missing.push(fw + ' ' + id)
      if (fw === 'angular') {
        for (const prop of [
          'view',
          'defaultView',
          'views',
          'columns',
          'yearsPerPage',
          'viewChange',
        ]) {
          if (!text.includes("'" + prop + "'")) missing.push(id + ' ' + prop)
        }
      }
    }
  }
  assert.deepEqual(missing, [])
}

if (!check || check === 'summaries') {
  const summaries = {
    field: /payment method.*billing address.*comments/i,
    empty: /projects/i,
    'native-select': /status/i,
    slider: /75/,
    toggle: /bookmark/i,
    'toggle-group': /star.*heart.*bookmark/i,
    'overflow-list': /width/i,
  }
  const missing = Object.entries(summaries).filter(([id, expected]) => {
    const row = readFileSync('packages/ui/docs/' + id + '.md', 'utf8')
      .split('\n')
      .find((l) => l.startsWith('| Default'))
    return !expected.test(row ?? '')
  })
  assert.deepEqual(missing, [])
}

if (!check || check === 'actions') {
  const failures: string[] = []
  for (const id of 'button input-group checkbox checkbox-group radio-group switch slider toggle toggle-group segment-group select combobox number-field tabs rating attachment sortable-list tags-input editable'.split(
    ' ',
  )) {
    const primitive = ['input-group', 'attachment'].includes(id) ? 'button' : id
    const source = readFileSync('packages/ui-angular/src/' + primitive + '/parts/index.ts', 'utf8')
    const inputs = Array.from(
      source.matchAll(/readonly (\w+Action|onActionError) = input/g),
      (m) => m[1],
    )
    assert.equal(inputs.length, 2, id)
    const bindings = item('angular', id).files[0].content.match(/inputs:\s*\[([^\]]*)\]/)?.[1] ?? ''
    for (const key of inputs) if (!bindings.includes("'" + key + "'")) failures.push(id + ' ' + key)
  }
  assert.deepEqual(failures, [])
}

if (!check || check === 'bindings') {
  const missing: string[] = []
  for (const [id, directive, keys] of [
    ['select', 'SelectRootPrimitive', 'isItemDisabled'],
    ['combobox', 'ComboboxRootPrimitive', 'isItemDisabled'],
    ['command', 'AutocompleteRootPrimitive', 'isItemDisabled'],
    ['popover', 'PopoverRootPrimitive', 'announce'],
    ['file-upload', 'FileUploadRootPrimitive', 'actionsRef'],
  ]) {
    const source: string = item('angular', id).files[0].content
    const host = source.split('directive: ' + directive + ',')[1]?.split('}')[0] ?? ''
    for (const key of keys.split(' '))
      if (!host.includes("'" + key + "'")) missing.push(id + ' ' + directive + ' ' + key)
  }
  assert.deepEqual(missing, [])
}

if (!check || check === 'panels') {
  const missing: string[] = []
  for (const [id, directive, keys] of [
    ['data-table', 'DataTableRootPrimitive', 'grid virtualized columnCount rowHighlighted'],
    ['data-table', 'PaginationRootPrimitive', 'focusMode orientation loopFocus'],
    ['sidebar', 'SidebarGroupContentPrimitive', 'keepMounted hiddenUntilFound'],
    ['sidebar', 'SidebarSubmenuPrimitive', 'keepMounted hiddenUntilFound'],
  ]) {
    const source: string = item('angular', id).files[0].content
    const host = source.split('directive: ' + directive + ',')[1]?.split('}')[0] ?? ''
    for (const key of keys.split(' '))
      if (!host.includes("'" + key + "'")) missing.push(id + ' ' + directive + ' ' + key)
  }
  assert.deepEqual(missing, [])
}

if (!check || check === 'carousel') {
  const source = readFileSync('apps/ui/app/islands/angular/UiCarousel.ts', 'utf8')
  assert.match(source, /uiCarousel[^>]*\[actionsRef\]="actions"[^>]*\(setApi\)="api = \$event"/)
  assert.match(source, /readonly actions = \{ current: null \}/)
  assert.match(readFileSync('packages/ui/docs/carousel.md', 'utf8'), /Angular.*actionsRef.*setApi/)
}

if (!check || check === 'positioners') {
  const missing: string[] = []
  for (const fw of libraries) {
    for (const id of 'select combobox popover tooltip hover-card dropdown-menu context-menu menubar navigation-menu'.split(
      ' ',
    )) {
      const files = item(fw, id).files as { content: string }[]
      const own = files.map((f) => f.content).join(' ')
      const text =
        id === 'menubar' && fw === 'angular'
          ? own.match(/class MenubarContent extends DropdownMenuContent/)
            ? item(fw, 'dropdown-menu').files[0].content
            : ''
          : own
      if (!text.includes('positionerProps') || (id !== 'menubar' && !text.includes('Positioner')))
        missing.push(fw + ' ' + id)
    }
  }
  assert.deepEqual(missing, [])
}

if (!check || check === 'labels') {
  const missing: string[] = []
  for (const fw of libraries) {
    for (const name of ['Select', 'Combobox']) {
      const names = exportedNames(item(fw, name.toLowerCase()).files)
      for (const suffix of ['Label', 'TriggerLabel']) {
        if (!names.includes(name + suffix)) missing.push(fw + ' ' + name + suffix)
      }
    }
  }
  assert.deepEqual(missing, [])
}

if (!check || check === 'parts') {
  const missing: string[] = []
  const parts = {
    'dropdown-menu': ['LinkItem', 'FilterProvider', 'Input', 'List', 'Clear', 'Empty'],
    'context-menu': ['LinkItem'],
    menubar: ['LinkItem'],
    sidebar: ['ResizeHandle', 'SwipeArea'],
    drawer: ['SwipeArea'],
    popover: ['Close'],
    carousel: ['TabList', 'Tab'],
    field: ['Item', 'Validity'],
    breadcrumb: ['Collection'],
    combobox: ['Status', 'Row'],
    toast: ['Positioner', 'Arrow'],
  }
  for (const fw of libraries) {
    for (const [id, suffixes] of Object.entries(parts)) {
      const prefix = id
        .split('-')
        .map((word) => word[0].toUpperCase() + word.slice(1))
        .join('')
      const names = exportedNames(item(fw, id).files)
      for (const suffix of suffixes) {
        if (!names.includes(prefix + suffix)) missing.push(fw + ' ' + prefix + suffix)
      }
    }
  }
  assert.deepEqual(missing, [])
}
