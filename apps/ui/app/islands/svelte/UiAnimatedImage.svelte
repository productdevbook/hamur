<script lang="ts">
  import {
    AnimatedImage,
    AnimatedImageImage,
    AnimatedImagePlayControl,
    AnimatedImageStill,
  } from '@hamur/ui/svelte/animated-image/index.js'
  import photo from '../../../../ui-examples/app/assets/animated-image-ball.gif'

</script>

<AnimatedImage>
  <AnimatedImagePlayControl />
  <AnimatedImageImage src={photo} alt="A blue ball bouncing across a pale floor" width={240} height={160} />
  <AnimatedImageStill />
</AnimatedImage>
