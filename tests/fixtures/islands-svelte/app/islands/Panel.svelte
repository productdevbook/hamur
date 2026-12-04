<script lang="ts">
  import { Island, useRoute } from "@hamur/adapter-svelte"
  import Counter from "./Counter.svelte"

  const route = useRoute()
</script>

<section>
  <p id="where">{`${route.name}|${route.matched.length}|${route.hash}|${Object.keys(route.meta).length}`}</p>
  <Island component={Counter} props={{ start: 5, label: "Inner" }} />
</section>
