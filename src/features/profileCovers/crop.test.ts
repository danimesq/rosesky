import {cropToPixels, isValidNormalizedCrop} from './crop'

describe('normalized profile-cover crops', () => {
  it('accepts a crop contained by the source image', () => {
    expect(
      isValidNormalizedCrop({x: 1000, y: 2000, width: 5000, height: 6000}),
    ).toBe(true)
  })

  it('rejects crops extending beyond the source image', () => {
    expect(
      isValidNormalizedCrop({x: 9000, y: 0, width: 2000, height: 1000}),
    ).toBe(false)
  })

  it('converts basis points to source pixels', () => {
    expect(
      cropToPixels(
        {x: 1000, y: 2000, width: 5000, height: 6000},
        2000,
        1000,
      ),
    ).toEqual({originX: 200, originY: 200, width: 1000, height: 600})
  })
})
