import { getImage, getMeta, getSizes, imgAttributes, pictureAttributes } from "../runtime/index.ts"
import { createImg } from "./html-img.ts"
import { createPicture } from "./html-picture.ts"

export type { ImgProps, ImgState } from "./html-img.ts"
export type { PictureProps } from "./html-picture.ts"
export { getImage, getMeta, getSizes }
export const Img = createImg(imgAttributes)
export const Picture = createPicture(pictureAttributes)
