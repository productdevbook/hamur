<script lang="ts">
  import { Cascader } from '../../../src/cascader'

  const labels: Record<string, string> = {
    europe: 'Europe',
    germany: 'Germany',
    berlin: 'Berlin',
    munich: 'Munich',
    asia: 'Asia',
  }
  const childrenOf: Record<string, string[]> = { europe: ['germany'], germany: ['berlin', 'munich'] }
</script>

<Cascader.Root
  name="city"
  defaultValue="berlin"
  items={['europe', 'asia']}
  getItemChildren={(value: string) => childrenOf[value]}
  itemToStringLabel={(value: string) => labels[value]}
>
  <Cascader.Label>Location</Cascader.Label>
  <Cascader.Trigger>
    <Cascader.Value placeholder="Choose a city" />
    <Cascader.Icon />
  </Cascader.Trigger>
  <Cascader.Clear aria-label="Clear" />
  <Cascader.Portal>
    <Cascader.Positioner>
      <Cascader.Popup>
        <Cascader.Input aria-label="Search places" />
        <Cascader.Columns aria-label="Places">
          {#snippet children(columns)}
            {#each columns as column (column.level)}
              <Cascader.Column {column}>
                {#snippet children(items)}
                  {#each items as item (item)}
                    <Cascader.Item value={item}>
                      <Cascader.ItemText />
                      <Cascader.ItemIndicator />
                      <Cascader.ItemIcon />
                    </Cascader.Item>
                  {/each}
                {/snippet}
              </Cascader.Column>
            {/each}
          {/snippet}
        </Cascader.Columns>
        <Cascader.Empty>No places</Cascader.Empty>
        <Cascader.Status />
      </Cascader.Popup>
    </Cascader.Positioner>
  </Cascader.Portal>
</Cascader.Root>
<p>after</p>
