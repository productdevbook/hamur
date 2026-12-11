import { createSignal, Show } from 'solid-js'
import { SignaturePad } from '@hamur/ui-solid/signature-pad'
import type { SignaturePadRootActions } from '@hamur/ui-solid/signature-pad'

export default function SignaturePadExportExample() {
  const actionsRef: { current: SignaturePadRootActions | null } = { current: null }
  const [svg, setSvg] = createSignal('')
  const [png, setPng] = createSignal('')
  return (
    <div class="stack">
      <SignaturePad.Root class="signature-pad" actionsRef={actionsRef}>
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
          onClick={() => setSvg(actionsRef.current?.toSVG({ padding: 8 }) || 'The pad is empty.')}
        >
          Export SVG
        </button>
        <button
          class="button"
          type="button"
          onClick={() => setPng(actionsRef.current?.toDataURL({ padding: 8 }) ?? '')}
        >
          Export PNG
        </button>
      </div>
      <Show when={png()}>
        <img class="signature-pad-image" src={png()} alt="The signature as PNG" />
      </Show>
      <Show when={svg()}>
        <pre class="output signature-pad-svg">{svg()}</pre>
      </Show>
    </div>
  )
}
