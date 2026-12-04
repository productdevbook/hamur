import { useNavigation } from "@hamur/adapter-solid"

export default function SlowPending() {
  const navigation = useNavigation()
  return <p>{`Loading ${navigation().to ?? ""}`}</p>
}
