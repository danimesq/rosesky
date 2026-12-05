import {type l} from '@atproto/lex'
import {isValidDid} from '@atproto/syntax'
import {upsertProfile} from '@bsky/sdk'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'

import {uploadBlob} from '#/lib/api'
import {createServiceClient} from '#/lib/lexClient'
import {isRecordNotFoundError} from '#/lib/xrpc-error'
import {type ImageMeta} from '#/state/gallery'
import {useAppviewClient, usePdsClient, useSession} from '#/state/session'
import {com} from '#/lexicons'
import {createSourceCidV1Blake3} from './cid'

export const PROFILE_COVER_COLLECTION = 'app.rosesky.actor.profilecover'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPdsService(
  value: unknown,
): value is {
  id: string
  type: 'AtprotoPersonalDataServer'
  serviceEndpoint: string
} {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.id === '#atproto_pds' || value.id.endsWith('#atproto_pds')) &&
    value.type === 'AtprotoPersonalDataServer' &&
    typeof value.serviceEndpoint === 'string'
  )
}

function isBlobRef(value: unknown): value is l.BlobRef {
  if (!isRecord(value) || typeof value.mimeType !== 'string') return false
  if ('ref' in value) {
    return (
      value.ref !== null &&
      typeof value.ref === 'object' &&
      typeof value.size === 'number'
    )
  }
  return typeof value.cid === 'string' && value.cid.length > 0
}

function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0
  )
}

/**
 * Validate untrusted PDS data before using its blob references in rendering.
 */
function isProfileCoverRecord(value: unknown): value is ProfileCoverRecord {
  if (!isRecord(value)) return false
  return (
    value.$type === PROFILE_COVER_COLLECTION &&
    value.version === 1 &&
    isBlobRef(value.source) &&
    typeof value.sourceCidV1Blake3 === 'string' &&
    value.sourceCidV1Blake3.length > 0 &&
    isPositiveInteger(value.sourceWidth) &&
    isPositiveInteger(value.sourceHeight) &&
    typeof value.desktopBannerCid === 'string' &&
    value.desktopBannerCid.length > 0 &&
    isBlobRef(value.mobileBanner) &&
    isBlobRef(value.tvBanner)
  )
}

/** Support both current typed blobs and legacy ATProto blob references. */
function getBlobCid(blob: l.BlobRef): string {
  return 'ref' in blob ? String(blob.ref) : blob.cid
}

export interface ProfileCoverRecord {
  $type: typeof PROFILE_COVER_COLLECTION
  version: 1
  source: l.BlobRef
  sourceCidV1Blake3: string
  sourceWidth: number
  sourceHeight: number
  desktopBannerCid: string
  mobileBanner: l.BlobRef
  tvBanner: l.BlobRef
}

export interface SaveProfileCoverParams {
  source: ImageMeta
  desktop: ImageMeta
  mobile: ImageMeta
  tv: ImageMeta
}

/**
 * Resolve the actor's PDS from their DID document and read their public
 * responsive-cover record. Never query the viewer's PDS for another DID.
 */
export function useProfileCoverQuery(did: string) {
  const appviewClient = useAppviewClient()

  return useQuery({
    queryKey: ['profile-cover', did],
    enabled: !!did,
    queryFn: async () => {
      if (!isValidDid(did)) return undefined

      const {didDoc} = await appviewClient.call(
        com.atproto.identity.resolveDid,
        {did},
      )
      if (!isRecord(didDoc) || !Array.isArray(didDoc.service)) {
        return undefined
      }
      const pds = didDoc.service.find(isPdsService)?.serviceEndpoint
      if (!pds) return undefined

      const client = createServiceClient(pds)
      const result = await client
        .call(com.atproto.repo.getRecord, {
          repo: did,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })
      if (!result || !isProfileCoverRecord(result.value)) return undefined
      return {
        record: result.value,
        pdsUrl: pds,
      }
    },
  })
}

/**
 * Uploads the untouched source and all three renditions, then writes the
 * standard Bluesky Desktop banner and Rosesky-only Mobile/TV blob references.
 *
 * The operations are deliberately ordered so the custom record never points
 * at blobs that have not been uploaded. The standard banner and custom record
 * are separate writes, so a failed second write is surfaced to the caller.
 */
export function useSaveProfileCoverMutation() {
  const {currentAccount} = useSession()
  const pdsClient = usePdsClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      source,
      desktop,
      mobile,
      tv,
    }: SaveProfileCoverParams) => {
      if (!currentAccount) throw new Error('Not logged in')
      const accountDid = currentAccount.did
      if (!isValidDid(accountDid)) throw new Error('Invalid account DID')
      if (!source.width || !source.height) {
        throw new Error('Original image dimensions are missing')
      }

      const sourceBytes = await readImageBytes(source.path)
      if (sourceBytes.byteLength > 10_000_000) {
        throw new Error('The original cover image must be 10 MB or smaller')
      }
      const sourceCidV1Blake3 = createSourceCidV1Blake3(sourceBytes)

      const [sourceUpload, desktopUpload, mobileUpload, tvUpload] =
        await Promise.all([
          uploadBlob(pdsClient, source.path, source.mime),
          uploadBlob(pdsClient, desktop.path, desktop.mime),
          uploadBlob(pdsClient, mobile.path, mobile.mime),
          uploadBlob(pdsClient, tv.path, tv.mime),
        ])

      // Desktop remains the standard Bluesky profile banner.
      await pdsClient.call(upsertProfile, existing => ({
        ...(existing || {}),
        banner: desktopUpload.blob,
      }))

      const desktopBannerCid = getBlobCid(desktopUpload.blob)

      const record: ProfileCoverRecord = {
        $type: PROFILE_COVER_COLLECTION,
        version: 1,
        source: sourceUpload.blob,
        sourceCidV1Blake3,
        sourceWidth: source.width,
        sourceHeight: source.height,
        desktopBannerCid,
        mobileBanner: mobileUpload.blob,
        tvBanner: tvUpload.blob,
      }

      const existing = await pdsClient
        .call(com.atproto.repo.getRecord, {
          repo: accountDid,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })

      const lexRecord: l.LexMap = {
        $type: record.$type,
        version: record.version,
        source: record.source,
        sourceCidV1Blake3: record.sourceCidV1Blake3,
        sourceWidth: record.sourceWidth,
        sourceHeight: record.sourceHeight,
        desktopBannerCid: record.desktopBannerCid,
        mobileBanner: record.mobileBanner,
        tvBanner: record.tvBanner,
      }

      await pdsClient.call(com.atproto.repo.putRecord, {
        repo: accountDid,
        collection: PROFILE_COVER_COLLECTION,
        rkey: 'self',
        record: lexRecord,
        validate: false,
        swapRecord: existing?.cid || null,
      })

      return record
    },
    onSuccess: async record => {
      await queryClient.invalidateQueries({
        queryKey: ['profile-cover', currentAccount?.did],
      })
      return record
    },
  })
}

/** Remove responsive renditions when the user removes their standard banner. */
export function useDeleteProfileCoverMutation() {
  const {currentAccount} = useSession()
  const pdsClient = usePdsClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      if (!currentAccount) throw new Error('Not logged in')
      const accountDid = currentAccount.did
      if (!isValidDid(accountDid)) throw new Error('Invalid account DID')
      const existing = await pdsClient
        .call(com.atproto.repo.getRecord, {
          repo: accountDid,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })
      if (!existing) return
      await pdsClient.call(com.atproto.repo.deleteRecord, {
        repo: accountDid,
        collection: PROFILE_COVER_COLLECTION,
        rkey: 'self',
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['profile-cover', currentAccount?.did],
      })
    },
  })
}

/** Build the public PDS blob URL for a profile-cover rendition. */
export function getProfileCoverBlobUrl(
  pdsUrl: string,
  did: string,
  blob: l.BlobRef,
): string {
  const url = new URL('/xrpc/com.atproto.sync.getBlob', pdsUrl)
  url.searchParams.set('did', did)
  url.searchParams.set('cid', getBlobCid(blob))
  return url.toString()
}

/**
 * Read image bytes from data, blob, or native file URIs without fetch(file://).
 */
async function readImageBytes(path: string): Promise<Uint8Array> {
  if (
    path.startsWith('data:') ||
    path.startsWith('blob:') ||
    /^https?:/.test(path)
  ) {
    return new Uint8Array(await (await fetch(path)).arrayBuffer())
  }

  const uri = path.startsWith('/') ? `file://${path}` : path
  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.onload = () => {
      if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
        if (!(xhr.response instanceof ArrayBuffer)) {
          reject(new Error('Failed to read original profile-cover image'))
          return
        }
        resolve(new Uint8Array(xhr.response))
      } else {
        reject(
          new Error(
            `Failed to read original profile-cover image: ${xhr.status}`,
          ),
        )
      }
    }
    xhr.onerror = () =>
      reject(new Error('Failed to read original profile-cover image'))
    xhr.responseType = 'arraybuffer'
    xhr.open('GET', uri, true)
    xhr.send(null)
  })
}
