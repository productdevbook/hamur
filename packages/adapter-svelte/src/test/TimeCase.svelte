<script lang="ts">
  import { Time } from "../index.ts"

  const datetime = "2026-11-15T15:45:00Z"
</script>

<div
  ><Time {datetime} locale="en-US" timeZone="Asia/Tokyo" year="numeric" month="2-digit" day="2-digit" /><Time
    {datetime}
  /><Time datetime={new Date(datetime)} locale="en" relative /></div
>
