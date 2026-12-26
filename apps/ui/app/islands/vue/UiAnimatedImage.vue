<script setup lang="ts">
import {
  AnimatedImage,
  AnimatedImageImage,
  AnimatedImagePlayControl,
  AnimatedImageStill,
} from '@hamur/ui/vue/animated-image'
import photo from '../../../../ui-examples/app/assets/animated-image-ball.gif'
</script>

<template>
  <AnimatedImage>
    <AnimatedImagePlayControl />
    <AnimatedImageImage
      :src="photo"
      alt="A blue ball bouncing across a pale floor"
      :width="240"
      :height="160"
    />
    <AnimatedImageStill />
  </AnimatedImage>
</template>
