import * as React from 'react'
import { SignaturePad } from '@hamur/ui-react/signature-pad'

export default function SignaturePadExportExample() {
  const actionsRef = React.useRef<SignaturePad.Root.Actions | null>(null)
  const [svg, setSvg] = React.useState('')
  const [png, setPng] = React.useState('')
  return (
    <div className="stack">
      <SignaturePad.Root className="signature-pad" actionsRef={actionsRef}>
        <SignaturePad.Control className="signature-pad-control" aria-label="Signature">
          <SignaturePad.Guide className="signature-pad-guide">×</SignaturePad.Guide>
          <SignaturePad.Strokes />
        </SignaturePad.Control>
        <SignaturePad.Clear className="button signature-pad-button">Clear</SignaturePad.Clear>
      </SignaturePad.Root>
      <div className="row">
        <button
          className="button"
          type="button"
          onClick={() => setSvg(actionsRef.current?.toSVG({ padding: 8 }) || 'The pad is empty.')}
        >
          Export SVG
        </button>
        <button
          className="button"
          type="button"
          onClick={() => setPng(actionsRef.current?.toDataURL({ padding: 8 }) ?? '')}
        >
          Export PNG
        </button>
      </div>
      {png ? <img className="signature-pad-image" src={png} alt="The signature as PNG" /> : null}
      {svg ? <pre className="output signature-pad-svg">{svg}</pre> : null}
    </div>
  )
}
