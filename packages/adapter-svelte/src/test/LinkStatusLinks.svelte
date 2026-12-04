<script lang="ts">
  import { Link } from "../index.ts"
  import LinkStatus from "./LinkStatus.svelte"
</script>

<Link to="/a"><LinkStatus /></Link>
<Link to="/b"><LinkStatus /></Link>
<LinkStatus />
