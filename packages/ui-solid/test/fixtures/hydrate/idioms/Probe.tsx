import { useCSPContext } from '../../../../src/csp-provider'
import { useDirection } from '../../../../src/direction-provider'

export function Probe() {
  const direction = useDirection()
  const csp = useCSPContext()
  return (
    <span
      data-direction={direction()}
      data-nonce={csp().nonce}
      data-disabled={String(csp().disableStyleElements)}
    />
  )
}
