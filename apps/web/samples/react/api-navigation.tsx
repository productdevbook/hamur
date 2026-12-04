import { useNavigation } from "@hamur/adapter-react"
import type { NavigationState } from "@hamur/adapter-react"

const busy = (navigation: NavigationState) => navigation.state === "loading"

export default function Progress() {
  const navigation = useNavigation()
  return busy(navigation) ? <div role="progressbar">Going to {navigation.to}</div> : null
}
