import { Await, ServerIsland, useData } from "@hamur/adapter-react"

export const meta = { rules: { prerender: "shell" } }

export default function Product() {
  const { title, greeting } = useData<{ title: string; greeting: Promise<string> }>()
  return (
    <main>
      <h1>{title}</h1>
      <Await resolve={greeting} fallback={<p id="greeting-fallback">Loading the greeting</p>}>
        {(text) => <p id="greeting">{text}</p>}
      </Await>
      <ServerIsland name="User" fallback={<p id="user-fallback">Loading the user</p>} />
    </main>
  )
}
