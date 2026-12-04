import {blake3} from '@noble/hashes/blake3.js'
import {base32} from 'multiformats/bases/base32'
import {CID} from 'multiformats/cid'
import * as Digest from 'multiformats/hashes/digest'

/**
 * BLAKE3 multihash code currently used by the Peepz content identifier.
 * This code is draft in the Multicodec registry, so keep it explicit here.
 */
export const BLAKE3_MULTIHASH_CODE = 0x1e
export const RAW_MULTICODEC_CODE = 0x55

/**
 * Create a CIDv1 (raw codec, BLAKE3-256, base32) for the exact byte sequence.
 *
 * This identifier is separate from the ATProto blob CID returned by the PDS.
 * Never use this CID as the `blob.ref` in an ATProto record.
 */
export function createSourceCidV1Blake3(bytes: Uint8Array): string {
  const hash = blake3(bytes)
  const digest = Digest.create(BLAKE3_MULTIHASH_CODE, hash)
  return CID.create(1, RAW_MULTICODEC_CODE, digest).toString(base32)
}
