import { Link, useRouter } from "../index.ts"

export default function BasedLinks() {
  const router = useRouter()
  router.navigate("/about")
  router.replace("/", { scroll: false })
  router.prefetch("/blog?x=1")
  router.navigate({ name: "blog-slug", params: { slug: "x" } })
  router.navigate("https://example.com/" as string)
  router.prefetch("#top")
  return (
    <>
      <Link to="/about">About</Link>
      <Link to="/">Home</Link>
      <Link to="https://example.com/x">Ext</Link>
      <Link to="?page=2">Query</Link>
      <Link to="#top">Hash</Link>
    </>
  )
}
