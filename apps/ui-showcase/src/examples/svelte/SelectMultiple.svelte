<script lang="ts">
  import { Select } from '@hamur/ui-svelte/select'
  import { play } from '../play'

  const languages = {
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    python: 'Python',
    java: 'Java',
    csharp: 'C#',
    php: 'PHP',
    cpp: 'C++',
    rust: 'Rust',
    go: 'Go',
    swift: 'Swift',
  }

  type Language = keyof typeof languages

  const values = Object.keys(languages) as Language[]

  function renderValue(value: Language[]) {
    if (value.length === 0) {
      return 'Select languages'
    }
    const firstLanguage = languages[value[0]]
    const additionalLanguages = value.length > 1 ? ` (+${value.length - 1} more)` : ''
    return firstLanguage + additionalLanguages
  }
</script>

<Select.Root multiple defaultValue={['javascript', 'typescript']} {...play('Root')}>
  <div class="field">
    <Select.Label class="select-label" {...play('Label')}>Languages</Select.Label>
    <Select.Trigger class="select" {...play('Trigger')}>
      <Select.Value class="select-value" {...play('Value')}>
        {#snippet children(value: Language[])}{renderValue(value)}{/snippet}
      </Select.Value>
      <Select.Icon class="select-icon" {...play('Icon')} />
    </Select.Trigger>
  </div>
  <Select.Portal {...play('Portal')}>
    <Select.Positioner
      class="select-positioner"
      sideOffset={6}
      alignItemWithTrigger={false}
      {...play('Positioner')}
    >
      <Select.Popup class="select-popup select-list" {...play('Popup')}>
        {#each values as value (value)}
          <Select.Item {value} class="select-item" {...play('Item')}>
            <Select.ItemIndicator class="select-item-indicator" {...play('ItemIndicator')}>✓</Select.ItemIndicator>
            <Select.ItemText class="select-item-text" {...play('ItemText')}>{languages[value]}</Select.ItemText>
          </Select.Item>
        {/each}
      </Select.Popup>
    </Select.Positioner>
  </Select.Portal>
</Select.Root>
