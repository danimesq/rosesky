export const CROP_BASIS = 10_000

export interface NormalizedCrop {
  /** Left edge in basis points of the original image. */
  x: number
  /** Top edge in basis points of the original image. */
  y: number
  /** Width in basis points of the original image. */
  width: number
  /** Height in basis points of the original image. */
  height: number
}

export function isValidNormalizedCrop(crop: NormalizedCrop): boolean {
  const values = [crop.x, crop.y, crop.width, crop.height]
  if (!values.every(Number.isInteger)) return false
  if (crop.x < 0 || crop.y < 0 || crop.width < 1 || crop.height < 1) {
    return false
  }
  if (crop.x + crop.width > CROP_BASIS) return false
  if (crop.y + crop.height > CROP_BASIS) return false
  return true
}

/** Convert a normalized crop to integer source-image pixel coordinates. */
export function cropToPixels(
  crop: NormalizedCrop,
  sourceWidth: number,
  sourceHeight: number,
) {
  if (!isValidNormalizedCrop(crop)) {
    throw new Error('Invalid normalized profile-cover crop')
  }
  if (
    !Number.isInteger(sourceWidth) ||
    !Number.isInteger(sourceHeight) ||
    sourceWidth < 1 ||
    sourceHeight < 1
  ) {
    throw new Error('Invalid profile-cover source dimensions')
  }

  const left = Math.floor((crop.x * sourceWidth) / CROP_BASIS)
  const top = Math.floor((crop.y * sourceHeight) / CROP_BASIS)
  const right = Math.min(
    sourceWidth,
    Math.round(((crop.x + crop.width) * sourceWidth) / CROP_BASIS),
  )
  const bottom = Math.min(
    sourceHeight,
    Math.round(((crop.y + crop.height) * sourceHeight) / CROP_BASIS),
  )

  return {
    originX: left,
    originY: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  }
}
