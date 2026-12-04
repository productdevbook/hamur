<script lang="ts">
  import { Link, useFetch, useNavigation } from "@hamur/adapter-svelte"

  const result = useFetch<{ v: string }>("/api/slowdata")
  const navigation = useNavigation()
</script>

<main>
  <h1>Slow</h1>
  <p>Slow: {result.data?.v ?? "loading"}</p>
  <p>Navigation: {navigation.state}</p>
  <Link to="/about">About</Link>
  <div style="height: 1500px"></div>
  <div id="s2">S2</div>
  <div style="height: 3000px"></div>
</main>
