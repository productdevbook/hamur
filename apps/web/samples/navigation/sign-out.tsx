import { useRouter } from "@hamur/adapter-react"

export function SignOut() {
  const router = useRouter()
  return (
    <button type="button" onClick={() => router.navigate("/login")}>
      Sign out
    </button>
  )
}
