import { useNavigation } from "../index.ts"

export default function NavigationPhase() {
  const navigation = useNavigation()
  return <p>{navigation().state}</p>
}
