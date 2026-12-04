<script lang="ts">
  import { Link } from "../index.ts"
</script>

<Link to="/a" viewTransition>A</Link>
<Link to="/b" viewTransition={{ types: ["slide", "fast"] }}>B</Link>
<Link to="/c" viewTransition={false}>C</Link>
<Link to="/d">D</Link>
