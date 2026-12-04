<script module>
  export const search = {
    "~standard": {
      version: 1,
      vendor: "conformance",
      validate(input) {
        const page = input.page === undefined ? 1 : Number(input.page)
        return Number.isInteger(page) && page >= 1
          ? { value: { page } }
          : { issues: [{ message: "page must be a positive integer", path: ["page"] }] }
      },
    },
  }
</script>

<script>
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<main>
  <h1>Posts</h1>
  <p>Page: {typeof route.search.page} {route.search.page}</p>
</main>
