/*
 * The Jest suite mocks multiformats/cid globally to keep unrelated tests
 * lightweight. These vectors verify real CID encoding, so use the real module.
 */
jest.unmock('multiformats/cid')

import {createSourceCidV1Blake3} from './cid'

function hexToBytes(hex: string) {
  return Uint8Array.from(hex.match(/.{2}/g) ?? [], byte =>
    Number.parseInt(byte, 16),
  )
}

describe('createSourceCidV1Blake3', () => {
  it('matches the BLAKE3-256 empty-input test vector', () => {
    const cid = createSourceCidV1Blake3(new Uint8Array())
    expect(cid).toBe(
      'bafkr4ifpcne3t5pzugtkaqcn5i3nzskjtpfslsnnyejlpte2spfoihzsmi',
    )
  })

  it('matches the BLAKE3-256 abc digest before CID encoding', () => {
    // BLAKE3 official test vector: BLAKE3("abc").
    const digest = hexToBytes(
      '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85',
    )
    expect(digest).toHaveLength(32)
    expect(createSourceCidV1Blake3(new TextEncoder().encode('abc'))).toBe(
      'bafkr4ideg6z2yocgkez77nr3outtvdnvjdcvqrs5phnqh7jvtrwnlpm5qu',
    )
  })
})
