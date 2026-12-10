import { Spinner } from '@hamur/ui/react/spinner'

export default function SpinnerDemo() {
  return (
    <div className="flex items-center gap-2 text-sm">
      <Spinner />
      <span>Saving changes</span>
    </div>
  )
}
