import { useRouter } from "@hamur/adapter-react"

export default function Billing() {
  const router = useRouter()
  return (
    <button type="button" onClick={() => router.navigate("https://billing.example.com/", { external: true })}>
      Billing
    </button>
  )
}
