import { navigateTo } from "hamur/app"

export default function ClearSearch() {
  return (
    <button type="button" onClick={() => void navigateTo("/search", { replace: true })}>
      Clear
    </button>
  )
}
