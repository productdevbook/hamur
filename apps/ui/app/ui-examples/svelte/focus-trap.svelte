<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { Field, FieldLabel } from '#lib/components/ui/field/index.js'
  import { FocusTrap } from '#lib/components/ui/focus-trap/index.js'
  import { Input } from '#lib/components/ui/input/index.js'

  let open = $state(false)
</script>

<!-- shadcn has no Focus Trap; the panel is a bordered box around the Field and the Buttons. -->
<div class="flex w-80 max-w-full flex-col items-start gap-4">
  <Button variant="outline" onclick={() => (open = true)}>Open panel</Button>
  {#if open}
    <FocusTrap
      role="group"
      aria-label="Quick note"
      class="flex w-full flex-col gap-4 rounded-lg border p-4"
      onActiveChange={(active: boolean) => {
        if (!active) open = false
      }}
    >
      <Field>
        <FieldLabel>Title</FieldLabel>
        <Input />
      </Field>
      <div class="flex justify-end gap-2">
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button onclick={() => (open = false)}>Save</Button>
      </div>
    </FocusTrap>
  {/if}
</div>
