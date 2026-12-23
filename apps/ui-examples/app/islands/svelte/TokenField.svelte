<script lang="ts">
  import { TokenField } from '@hamur/ui-svelte/token-field'
  import { play } from './_play'

  interface Entry {
    label: string
    handle: string
  }
  
  const people: Entry[] = [
    { label: 'Alice Johnson', handle: 'alice' },
    { label: 'Ben Okafor', handle: 'ben' },
    { label: 'Chloé Martin', handle: 'chloe' },
    { label: 'Dmitri Ivanov', handle: 'dmitri' },
    { label: 'Emma Larsen', handle: 'emma' },
  ]
  
  const commands: Entry[] = [
    { label: 'Summarize', handle: 'summarize' },
    { label: 'Translate', handle: 'translate' },
    { label: 'Explain', handle: 'explain' },
  ]
  
  const triggers = ['@', { char: '/', startOfLine: true }]
  
  const toToken = (entry: Entry, trigger: string) => ({
    text: `${trigger}${entry.handle}`,
    kind: trigger === '/' ? 'command' : 'person',
    value: entry.handle,
  })

  let trigger = $state('@')
  const onQueryChange = (query: { trigger: string } | null) => {
    if (query) trigger = query.trigger
  }
</script>

<TokenField.Root
  placeholder="Ask something, @ a teammate, or start a line with /"
  multiline
  trigger={triggers}
  items={trigger === '/' ? commands : people}
  itemToToken={toToken}
  {...play('Root', { onQueryChange })}
>
  <div class="field">
    <span class="select-label">Prompt</span>
    <TokenField.Input
      class="token-field"
      aria-label="Prompt"
      {...play('Input')}
    />
  </div>
  <TokenField.Portal {...play('Portal')}>
    <TokenField.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
      <TokenField.Popup class="select-popup token-field-popup" {...play('Popup')}>
        <TokenField.Empty class="combobox-empty" {...play('Empty')}>No matches.</TokenField.Empty>
        <TokenField.List
          aria-label={trigger === '/' ? 'Commands' : 'Teammates'}
          class="select-list"
          {...play('List')}
        >
          <TokenField.Collection {...play('Collection')}>
            {#snippet children(entry: Entry)}
              <TokenField.Item value={entry} class="select-item plain" {...play('Item')}>
                {entry.label}
              </TokenField.Item>
            {/snippet}
          </TokenField.Collection>
        </TokenField.List>
      </TokenField.Popup>
    </TokenField.Positioner>
  </TokenField.Portal>
</TokenField.Root>
