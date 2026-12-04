<script lang="ts">
  import { Link, useResolvedPath } from "../index.ts"
  const resolved = useResolvedPath("./edit", { relative: "route" })
</script>

<div>
  <Link to=".." relative="route">up</Link>
  <Link to="./edit" relative="route">edit</Link>
  <Link to="./edit">plain</Link>
  <p>{resolved.value}</p>
</div>
