<script lang="ts">
  import {
    Cascader,
    CascaderClear,
    CascaderColumn,
    CascaderColumns,
    CascaderItem,
    CascaderItemIcon,
    CascaderItemIndicator,
    CascaderItemText,
    CascaderLabel,
    CascaderPopup,
    CascaderPortal,
    CascaderPositioner,
    CascaderTrigger,
    CascaderValue,
  } from '@hamur/ui/svelte/cascader'

  const labels: Record<string, string> = {
    asia: 'Asia',
    japan: 'Japan',
    tokyo: 'Tokyo',
    osaka: 'Osaka',
    korea: 'Korea',
    seoul: 'Seoul',
    busan: 'Busan',
    europe: 'Europe',
    france: 'France',
    paris: 'Paris',
    lyon: 'Lyon',
    germany: 'Germany',
    berlin: 'Berlin',
    munich: 'Munich',
  }
  const childrenOf: Record<string, string[]> = {
    asia: ['japan', 'korea'],
    japan: ['tokyo', 'osaka'],
    korea: ['seoul', 'busan'],
    europe: ['france', 'germany'],
    france: ['paris', 'lyon'],
    germany: ['berlin', 'munich'],
  }
  const roots = ['asia', 'europe']
</script>

<!-- shadcn has no Cascader; the content follows the headless Cascader's demo. -->
<Cascader
  items={roots}
  getItemChildren={(value: string) => childrenOf[value]}
  itemToStringLabel={(value: string) => labels[value]}
  defaultValue="tokyo"
>
  <div class="grid gap-2">
    <CascaderLabel>Location</CascaderLabel>
    <div class="flex items-center gap-1">
      <CascaderTrigger class="w-64">
        <CascaderValue placeholder="Choose a city" />
      </CascaderTrigger>
      <CascaderClear />
    </div>
  </div>
  <CascaderPortal>
    <CascaderPositioner>
      <CascaderPopup>
        <CascaderColumns aria-label="Places">
          {#snippet children(columns)}
            {#each columns as column (column.level)}
              <CascaderColumn {column}>
                {#snippet children(items)}
                  {#each items as item (item)}
                    <CascaderItem value={item}>
                      <CascaderItemText />
                      <CascaderItemIndicator />
                      <CascaderItemIcon />
                    </CascaderItem>
                  {/each}
                {/snippet}
              </CascaderColumn>
            {/each}
          {/snippet}
        </CascaderColumns>
      </CascaderPopup>
    </CascaderPositioner>
  </CascaderPortal>
</Cascader>
