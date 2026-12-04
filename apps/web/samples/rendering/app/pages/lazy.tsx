import { defineLazyHydrationComponent } from "@hamur/adapter-react"

const Comments = defineLazyHydrationComponent("visible", () => import("../components/Comments"), {
  rootMargin: "200px",
})

export default function Lazy() {
  return (
    <main>
      <h1>A post</h1>
      <Comments postId="42" onHydrated={() => console.log("comments hydrated")} />
    </main>
  )
}
