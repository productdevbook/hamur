import { getImage, getMeta, getSizes, imgAttributes, pictureAttributes } from "../runtime/index.ts"
import { createImg } from "./preact-img.ts"
import { createPicture } from "./preact-picture.ts"

export type { ImgProps, ImgState } from "./preact-img.ts"
export type { PictureProps } from "./preact-picture.ts"
export { getImage, getMeta, getSizes }
export const Img = createImg(imgAttributes)
export const Picture = createPicture(pictureAttributes)
