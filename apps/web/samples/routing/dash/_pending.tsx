import { useNavigation } from "@hamur/adapter-react"

export default function DashPending() {
  const navigation = useNavigation()
  return <p>{`Loading ${navigation.to ?? ""}`}</p>
}
