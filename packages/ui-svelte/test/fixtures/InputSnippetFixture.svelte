<script lang="ts">
  import { Input } from '../../src/input'
</script>

<Input>
  {#snippet render(props, state)}
    <textarea {...props} data-state={String(state.disabled)}></textarea>
  {/snippet}
</Input>
