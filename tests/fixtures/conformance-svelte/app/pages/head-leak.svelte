<script lang="ts">
  import { Link, useFetch, useHead } from "@hamur/adapter-svelte"

  useHead({ meta: [{ name: "k32" }] })
  const result = useFetch<{ hello: string }>("/api/hello")
</script>

<main>
  <h1>Head leak</h1>
  <p>Hello: {result.data?.hello ?? "loading"}</p>
  <Link to="/about">About</Link>
</main>
