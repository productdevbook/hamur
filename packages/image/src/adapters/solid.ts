import { getImage, getMeta, getSizes, imgAttributes, pictureAttributes } from "../runtime/index.ts"
import { createImg } from "./solid-img.ts"
import { createPicture } from "./solid-picture.ts"

export type { ImgProps, ImgState } from "./solid-img.ts"
export type { PictureProps } from "./solid-picture.ts"
export { getImage, getMeta, getSizes }
export const Img = createImg(imgAttributes)
export const Picture = createPicture(pictureAttributes)
