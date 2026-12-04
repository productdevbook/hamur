<script lang="ts">
  import { goto } from "$app/navigation";

  let { data } = $props();

  function back() {
    void goto("/");
  }
</script>

<h1>{data.title}</h1>
<p>Post {data.slug}, read by load</p>
<button onclick={back}>Back</button>
