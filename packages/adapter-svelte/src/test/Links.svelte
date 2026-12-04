<script lang="ts">
  import { Link } from "../index.ts"
</script>

<Link to="/about">About</Link>
<Link to="/a" replace prefetchOn="visibility">A</Link>
<Link to="/b" prefetch={false} class="nav">B</Link>
<Link to="/c" prefetchOn={{ visibility: true, interaction: true }}>C</Link>
<Link to="/d" prefetch={false}>D</Link>
