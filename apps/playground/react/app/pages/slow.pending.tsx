import { useNavigation } from "@hamur/adapter-react"

export default function SlowPending() {
  const navigation = useNavigation()
  return <p>{`Loading ${navigation.to ?? ""}`}</p>
}
