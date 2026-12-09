<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'
</script>

<Field.Root name="email" class="field" validationMode="onBlur" {...play('Root')}>
  <Field.Label {...play('Label')}>Email</Field.Label>
  <Field.Control class="input" type="email" required placeholder="name@example.com" {...play('Control')} />
  <Field.Description class="muted" {...play('Description')}>We never share your address.</Field.Description>
  <Field.Error class="error" {...play('Error')} />
</Field.Root>
