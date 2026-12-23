<script lang="ts">
  import { AnimatedImage } from '../../../src/animated-image'
</script>

<AnimatedImage.Root>
  <AnimatedImage.PlayControl />
  <AnimatedImage.Image alt="A cat" src="/cat.gif" stillSrc="/cat.png" />
</AnimatedImage.Root>
<AnimatedImage.Root>
  <AnimatedImage.PlayControl />
  <AnimatedImage.Image alt="A cat" src="/cat.gif" />
  <AnimatedImage.Still />
</AnimatedImage.Root>
