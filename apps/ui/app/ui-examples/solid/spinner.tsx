import { Spinner } from '@/components/ui/spinner'

export default function SpinnerDemo() {
  return (
    <div class="flex items-center gap-2 text-sm">
      <Spinner />
      <span>Saving changes</span>
    </div>
  )
}
