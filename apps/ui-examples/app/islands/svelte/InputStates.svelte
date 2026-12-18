<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Input } from '@hamur/ui-svelte/input'
  import { play } from './_play'
</script>

<Field.Root name="nickname" class="field input-states">
  <Field.Label>Nickname</Field.Label>
  <Input class="input" placeholder="What should we call you?" {...play('Input')} />
  <ul class="input-state-list" aria-label="Input states">
    <li class="input-state input-state-focused">Focused</li>
    <li class="input-state input-state-filled">Filled</li>
    <li class="input-state input-state-touched">Touched</li>
    <li class="input-state input-state-dirty">Dirty</li>
  </ul>
</Field.Root>
