import { useId, useState } from 'react'
import { Button } from '@hamur/ui-react/button'

export default function ButtonLoadingExample() {
  const [loading, setLoading] = useState(false)
  const labelId = useId()

  return (
    <Button
      className="button"
      disabled={loading}
      focusableWhenDisabled
      aria-labelledby={labelId}
      onClick={() => {
        setLoading(true)
        setTimeout(() => setLoading(false), 4000)
      }}
    >
      <span id={labelId}>{loading ? 'Submitting' : 'Submit'}</span>
    </Button>
  )
}
