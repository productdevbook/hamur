<script lang="ts">
  import { Tooltip } from '@hamur/ui-svelte/tooltip'
  import { TruncatedText } from '@hamur/ui-svelte/truncated-text'
  import { play } from './_play'

  const ITEMS = [
    {
      label: 'Cut at the end',
      truncate: 'end',
      lines: 1,
      text: 'Quarterly revenue report, northern region, final draft',
    },
    {
      label: 'Cut after two lines',
      truncate: 'end',
      lines: 2,
      text: 'The new checkout keeps the basket while you sign in, remembers the delivery address and shows the full price, taxes included, before the last step.',
    },
    {
      label: 'Cut in the middle',
      truncate: 'middle',
      lines: 1,
      text: 'storefront/packages/checkout/src/components/PaymentSummary.tsx',
    },
    { label: 'Fits, stays whole', truncate: 'end', lines: 1, text: 'Notes.md' },
  ] as const
</script>

<Tooltip.Provider>
  <div class="truncated-text-stack">
    <label class="truncated-text-wide">
      Box width
      <select class="truncated-text-toggle">
        <option value="box-narrow">Narrow</option>
        <option value="box-wide">Wide</option>
      </select>
    </label>
    {#each ITEMS as item (item.label)}
      <div>
        <span class="truncated-text-caption">{item.label}</span>
        <div class="truncated-text-box">
          <TruncatedText.Root truncate={item.truncate} lines={item.lines} {...play('Root', item === ITEMS[0])}>
            <TruncatedText.Text class="truncated-text-line" text={item.text} {...play('Text', item === ITEMS[0])} />
            <TruncatedText.Portal {...play('Portal', item === ITEMS[0])}>
              <TruncatedText.Positioner sideOffset={8} {...play('Positioner', item === ITEMS[0])}>
                <TruncatedText.Popup class="truncated-text-popup" {...play('Popup', item === ITEMS[0])}>
                  <TruncatedText.Arrow class="truncated-text-arrow" {...play('Arrow', item === ITEMS[0])} />
                  {item.text}
                </TruncatedText.Popup>
              </TruncatedText.Positioner>
            </TruncatedText.Portal>
          </TruncatedText.Root>
        </div>
      </div>
    {/each}
  </div>
</Tooltip.Provider>
