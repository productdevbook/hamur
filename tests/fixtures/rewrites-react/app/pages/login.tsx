import { useRoute } from "@hamur/adapter-react"

export default function Login() {
  const route = useRoute()
  return (
    <main>
      <h1>Login</h1>
      <p>{`Path ${route.path}`}</p>
      <p>{`Mask ${route.mask ?? "none"}`}</p>
    </main>
  )
}
