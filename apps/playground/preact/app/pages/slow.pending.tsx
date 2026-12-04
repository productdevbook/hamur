import { useNavigation } from "@hamur/adapter-preact"

export default function SlowPending() {
  const navigation = useNavigation()
  return <p>{`Loading ${navigation.to ?? ""}`}</p>
}
