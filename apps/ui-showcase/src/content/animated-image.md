# AnimatedImage

## Intro

An animated GIF, WebP, APNG or AVIF in an `img`, with a button that stops and plays it. Stopped, the image is either a still of your own (`stillSrc`) or its first frame, drawn on a canvas over it. Under `prefers-reduced-motion: reduce` it starts stopped.

The platform alone is often enough. When reduced motion is all you need and nobody has to stop the image otherwise, a `picture` does it with no script, correct from the server:

```html
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="still.jpg" />
  <img src="animation.gif" alt="A cat on a keyboard" />
</picture>
```

For a long animation use `video`, which is smaller than a GIF and pauses by itself. A moving image that starts by itself, lasts more than five seconds and sits beside other content needs a way to stop it (WCAG 2.2.2), which is what this component is for. A stop button does not make flashing content safe (WCAG 2.3.1).

Stopping shows the first frame, not the frame on screen: the web has no way to freeze the current one. With `stillSrc` the animation is not downloaded until it plays, and it then starts from the beginning in Chrome, while Firefox and Safari may go on with an animation they have already shown; without it the image keeps running under the canvas, so Play goes on where the animation is. A stopped image never moves: until `stillSrc` has loaded, and when the first frame cannot be drawn, its box is empty and its `alt` is still read. Only `stillSrc` is correct before the script has run: without it the image moves until it has loaded and the page has hydrated, also under reduced motion. An image of another origin works without CORS, as the canvas is only shown.



## Pattern

[Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/), named by what a press does

## Keyboard

| Keys             | Does                                                 | Part        | Test                                                                                                   |
| ---------------- | ---------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| `Tab`            | Moves to the PlayControl                             | PlayControl | `../../ui/src/animated-image/AnimatedImage.test.tsx` "is pressed with Enter and Space and keeps focus" |
| `Enter`, `Space` | Stops or plays the image; focus stays on the control | PlayControl | `../../ui/src/animated-image/AnimatedImage.test.tsx` "is pressed with Enter and Space and keeps focus" |

## Accessibility

| Part        | Sets                                                             | So that                                                     |
| ----------- | ---------------------------------------------------------------- | ----------------------------------------------------------- |
| Root        | no role                                                          | the image stays an image                                    |
| PlayControl | a native button named "Stop animation" or "Play animation"       | the name says what a press does; there is no `aria-pressed` |
| PlayControl | `aria-describedby` with the Image's id                           | several buttons on a page can be told apart                 |
| Image       | your `alt`, and it stays in the accessibility tree while stopped | the picture is described once, the same playing and stopped |
| Still       | `aria-hidden="true"`                                             | the canvas is not read as a second image                    |

- Give the Image an `alt`, empty when it is decorative. A decorative image that moves still needs the PlayControl.
- Place the PlayControl before the Image in the page and lay it over the image with CSS, so it is reached before the motion.
- Never hide the PlayControl while focus is inside the Root, and show it on touch devices, where there is no hover.
- Keep the PlayControl at least 24 by 24 CSS pixels, with a focus ring and an icon that stay visible on any picture.
- Do not nest the PlayControl in a link. To open something on a press of the image, put the link around the Image only.
- A text inside the PlayControl names it; `aria-label` or `aria-labelledby` replace the name, which then no longer changes with the state.

## Focus order

1. Nothing takes focus on mount.
2. The PlayControl is one tab stop. Focus stays on it when its name changes.

## Or something else

| Component                   | Pick it when                                                     |
| --------------------------- | ---------------------------------------------------------------- |
| [Marquee](marquee)          | your own content scrolls by itself                               |
| [MediaPlayer](media-player) | it is a video or a sound, with a position, a volume and captions |
| [Carousel](carousel)        | several images take turns                                        |

## Examples

| Example      | How                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| `hero`       | A GIF with the PlayControl over its corner, the first frame drawn on the Still and a badge of your own. |
| `still`      | A still of its own and `defaultPlaying={false}`: the animation is downloaded only when asked for.       |
| `controlled` | Two images with a controlled `playing` and one button that stops or plays them all.                     |

## Animation

AnimatedImage has no open or close state and animates no part of its own. Position the Root, give the Still the Image's box and crop (`object-fit` and `object-position`, in one rule for both) and raise the PlayControl above both.

```css
.Root {
  position: relative;
}
.Image {
  display: block;
  width: 100%;
  height: auto;
}
.Still {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.Image,
.Still {
  object-fit: cover;
  object-position: center;
}
.PlayControl {
  position: absolute;
  inset-inline-end: 8px;
  bottom: 8px;
  z-index: 1;
}
```

The Root carries `data-playing` and `data-reduced-motion`, so a badge of your own can show while stopped with `.Root:not([data-playing]) .Badge`. The Still is hidden by itself while the image plays.
