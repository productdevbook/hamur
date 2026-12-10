import { createSignal, createUniqueId } from 'solid-js'
import { Button } from '@hamur/ui-solid/button'

export default function ButtonLoadingExample() {
  const [loading, setLoading] = createSignal(false)
  const labelId = createUniqueId()

  return (
    <Button
      class="button"
      disabled={loading()}
      focusableWhenDisabled
      aria-labelledby={labelId}
      onClick={() => {
        setLoading(true)
        setTimeout(() => setLoading(false), 4000)
      }}
    >
      <span id={labelId}>{loading() ? 'Submitting' : 'Submit'}</span>
    </Button>
  )
}
