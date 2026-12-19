# Avatar

## Intro

An easily stylable avatar: the person's picture, with initials or an icon in its place while the image loads or when it fails.

## Pattern

Image with a text fallback

## Keyboard

Avatar takes no focus and has no keys of its own.

## Accessibility

| Part     | Sets                                            | So that                                                  |
| -------- | ----------------------------------------------- | -------------------------------------------------------- |
| Image    | renders an `<img>`, with the `alt` you give it  | the picture has a text alternative                       |
| Image    | `aria-hidden="true"` until the image has loaded | a screen reader does not read an image that is not there |
| Fallback | renders a `<span>` with your content            | initials or a label stand in when there is no image      |

## Focus order

1. Avatar is not focusable; focus passes over it.

## Or something else

Pick by what the picture has to do.

| Component                   | Pick it when                                                                           |
| --------------------------- | -------------------------------------------------------------------------------------- |
| [Button](button)            | the avatar opens something, such as an account menu; render the avatar inside a button |
| [PreviewCard](preview-card) | hovering a person's name or picture should show more about them                        |

## Examples

| Example | How                                                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | One avatar with an image and one with initials as Fallback.                                                                               |
| `group` | Four avatars overlap in a named group: one image with its initials behind it, two initials and a "+2" count; every avatar keeps its size. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Image {
    transition: opacity 150ms;
  }
}

.Image[data-starting-style],
.Image[data-ending-style] {
  opacity: 0;
}
```

With reduced motion there is no transition, and the image replaces the fallback at once: Base UI waits only for animations that run.
