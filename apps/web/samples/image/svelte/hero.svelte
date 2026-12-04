<script lang="ts">
  import { Img, Picture } from "@hamur/image/svelte"
</script>

<main>
  <Img src="/photos/a.jpg" width={1200} sizes="100vw md:50vw" alt="A lake at dawn" preload />
  <Picture src="/photos/b.png" width={600} format={["avif", "webp"]} alt="" />
</main>
