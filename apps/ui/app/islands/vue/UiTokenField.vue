<script setup lang="ts">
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
} from '@hamur/ui/vue/token-field'
const people = ['Ada', 'Ben', 'Chloé', 'Daria']
const toToken = (person: string) => ({ text: '@' + person, value: person })
</script>

<template>
  <TokenField
    :items="people"
    trigger="@"
    :item-to-token="toToken"
    placeholder="Type @ to mention someone"
  >
    <TokenFieldInput class="w-72 max-w-full" aria-label="Message" />
    <TokenFieldPortal>
      <TokenFieldPositioner>
        <TokenFieldPopup>
          <TokenFieldEmpty>No matches</TokenFieldEmpty>
          <TokenFieldList aria-label="Teammates">
            <TokenFieldCollection v-slot="person">
              <TokenFieldItem :value="person">{{ person }}</TokenFieldItem>
            </TokenFieldCollection>
          </TokenFieldList>
        </TokenFieldPopup>
      </TokenFieldPositioner>
    </TokenFieldPortal>
  </TokenField>
</template>
