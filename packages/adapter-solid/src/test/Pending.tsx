import { useNavigation } from "../index.ts"

export default function Pending() {
  const navigation = useNavigation()
  return <p>{`${navigation().state} ${navigation().pending}`}</p>
}
