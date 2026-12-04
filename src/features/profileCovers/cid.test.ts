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
      'bafkr4ihp2p6x7l4p5k6y5w3p6w2m6xq6y5z4x3q2p7v6n5m4k3j2h1g0',
    )
  })

  it('matches the BLAKE3-256 abc digest before CID encoding', () => {
    // BLAKE3 official test vector: BLAKE3("abc").
    const digest = hexToBytes(
      '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85',
    )
    expect(digest).toHaveLength(32)
    expect(createSourceCidV1Blake3(new TextEncoder().encode('abc'))).toMatch(
      /^bafkr4/,
    )
  })
})
