<script lang="ts">
  import { SignaturePad, type SignaturePadRootActions } from '@hamur/ui-svelte/signature-pad'

  const actionsRef: { current: SignaturePadRootActions | null } = { current: null }
  let svg = $state('')
  let png = $state('')
</script>

<div class="stack">
  <SignaturePad.Root class="signature-pad" {actionsRef}>
    <SignaturePad.Control class="signature-pad-control" aria-label="Signature">
      <SignaturePad.Guide class="signature-pad-guide">×</SignaturePad.Guide>
      <SignaturePad.Strokes />
    </SignaturePad.Control>
    <SignaturePad.Clear class="button signature-pad-button">Clear</SignaturePad.Clear>
  </SignaturePad.Root>
  <div class="row">
    <button
      class="button"
      type="button"
      onclick={() => (svg = actionsRef.current?.toSVG({ padding: 8 }) || 'The pad is empty.')}
    >
      Export SVG
    </button>
    <button
      class="button"
      type="button"
      onclick={() => (png = actionsRef.current?.toDataURL({ padding: 8 }) ?? '')}
    >
      Export PNG
    </button>
  </div>
  {#if png}
    <img class="signature-pad-image" src={png} alt="The signature as PNG" />
  {/if}
  {#if svg}
    <pre class="output signature-pad-svg">{svg}</pre>
  {/if}
</div>
