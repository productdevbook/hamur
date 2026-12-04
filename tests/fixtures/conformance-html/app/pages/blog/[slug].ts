import { Link, useData, useFetch } from "@hamur/adapter-html"

export default function Post(): string {
  const data = useData<{ post: string }>()
  const echo = useFetch<{ echo: string }>(() => `/api/echo/${data.post}`)
  const text = () => `Echo: ${echo.data?.echo ?? "loading"}`
  if (typeof document !== "undefined" && echo.status === "pending") {
    const stop = echo.subscribe(() => {
      const element = document.getElementById("echo")
      if (element?.dataset.post === data.post) element.textContent = text()
      if (echo.status !== "pending") stop()
    })
  }
  return `<main><h1>Post: ${data.post}</h1><p id="echo" data-post="${data.post}">${text()}</p>${Link({ to: "/blog/b", children: "Blog b" })}${Link({ to: { name: "blog-slug", params: { slug: "c" } }, children: "Blog c" })}</main>`
}
