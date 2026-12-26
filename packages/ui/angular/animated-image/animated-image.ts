import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  AnimatedImageRoot as AnimatedImageRootPrimitive,
  AnimatedImagePlayControl as AnimatedImagePlayControlPrimitive,
  AnimatedImageImage as AnimatedImageImagePrimitive,
  AnimatedImageStill as AnimatedImageStillPrimitive,
  AnimatedImagePicture as AnimatedImagePicturePrimitive,
  AnimatedImageSource as AnimatedImageSourcePrimitive,
} from '@hamur/ui-angular/animated-image'
import {
  animatedImageClassName,
  animatedImageImageClassName,
  animatedImagePlayControlClassName,
  animatedImageStillClassName,
} from '../../styles/animated-image.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAnimatedImage]',
  hostDirectives: [
    {
      directive: AnimatedImageRootPrimitive,
      inputs: ['playing', 'defaultPlaying', 'labels', 'actionsRef', 'className', 'styleFn'],
      outputs: ['playingChange'],
    },
  ],
  host: { 'data-slot': 'animated-image', '[class]': 'computedClass()' },
})
class AnimatedImage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(animatedImageClassName, this.userClass()))
}

@Directive({
  selector: '[uiAnimatedImagePlayControl]',
  hostDirectives: [
    {
      directive: AnimatedImagePlayControlPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'animated-image-play-control', '[class]': 'computedClass()' },
})
class AnimatedImagePlayControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      animatedImagePlayControlClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiAnimatedImageImage]',
  hostDirectives: [
    {
      directive: AnimatedImageImagePrimitive,
      inputs: ['stillSrc', 'src', 'id', 'srcSet', 'sizes', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'animated-image-image', '[class]': 'computedClass()' },
})
class AnimatedImageImage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(animatedImageImageClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAnimatedImageStill]',
  hostDirectives: [{ directive: AnimatedImageStillPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'animated-image-still', '[class]': 'computedClass()' },
})
class AnimatedImageStill {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(animatedImageStillClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAnimatedImagePicture]',
  hostDirectives: [{ directive: AnimatedImagePicturePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'animated-image-picture' },
})
class AnimatedImagePicture {}

@Directive({
  selector: '[uiAnimatedImageSource]',
  hostDirectives: [
    { directive: AnimatedImageSourcePrimitive, inputs: ['stillSrc', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'animated-image-source' },
})
class AnimatedImageSource {}

export {
  AnimatedImage,
  AnimatedImageImage,
  AnimatedImagePlayControl,
  AnimatedImageStill,
  AnimatedImagePicture,
  AnimatedImageSource,
}
