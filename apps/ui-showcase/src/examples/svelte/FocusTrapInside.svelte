<script lang="ts">
  import { FocusTrap } from '@hamur/ui-svelte/focus-trap'

  let open = $state(false)
  let bold = $state(false)
  let italic = $state(false)
  let toolbar = $state<HTMLElement | null>(null)
</script>

<div class="stack">
  <button class="button" type="button" onclick={() => (open = true)}>Write a note</button>
  {#if open}
    <div class="focus-trap-editor">
      <div bind:this={toolbar} class="toolbar" role="toolbar" aria-label="Format">
        <button
          class="toolbar-button"
          type="button"
          aria-pressed={bold}
          onclick={() => (bold = !bold)}
        >
          Bold
        </button>
        <button
          class="toolbar-button"
          type="button"
          aria-pressed={italic}
          onclick={() => (italic = !italic)}
        >
          Italic
        </button>
      </div>
      <FocusTrap
        class="focus-trap-region"
        inside={() => [toolbar]}
        onActiveChange={(active: boolean) => {
          if (!active) open = false
        }}
      >
        <label class="field">
          <span class="select-label">Note</span>
          <textarea
            class="input focus-trap-textarea"
            style:font-weight={bold ? 600 : undefined}
            style:font-style={italic ? 'italic' : undefined}
          ></textarea>
        </label>
        <div class="actions">
          <button class="button" type="button" onclick={() => (open = false)}>Done</button>
        </div>
      </FocusTrap>
    </div>
  {/if}
</div>
