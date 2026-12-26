<script lang="ts">
  import {
    TokenField,
    TokenFieldCollection,
    TokenFieldEmpty,
    TokenFieldInput,
    TokenFieldItem,
    TokenFieldList,
    TokenFieldPopup,
    TokenFieldPortal,
    TokenFieldPositioner,
  } from '@hamur/ui/svelte/token-field/index.js'
  const people = ['Ada', 'Ben', 'Chloé', 'Daria']
  const toToken = (person: string) => ({ text: '@' + person, value: person })
</script>

<TokenField items={people} trigger="@" itemToToken={toToken} placeholder="Type @ to mention someone">
  <TokenFieldInput class="w-72 max-w-full" aria-label="Message" />
  <TokenFieldPortal>
    <TokenFieldPositioner>
      <TokenFieldPopup>
        <TokenFieldEmpty>No matches</TokenFieldEmpty>
        <TokenFieldList aria-label="Teammates">
          <TokenFieldCollection>
            {#snippet children(person: string)}
              <TokenFieldItem value={person}>{person}</TokenFieldItem>
            {/snippet}
          </TokenFieldCollection>
        </TokenFieldList>
      </TokenFieldPopup>
    </TokenFieldPositioner>
  </TokenFieldPortal>
</TokenField>
