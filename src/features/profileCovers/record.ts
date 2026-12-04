import {type l} from '@atproto/lex'
import {type AtIdentifierString} from '@atproto/syntax'
import {upsertProfile} from '@bsky/sdk'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'

import {com} from '#/lexicons'
import {uploadBlob} from '#/lib/api'
import {createServiceClient} from '#/lib/lexClient'
import {isRecordNotFoundError} from '#/lib/xrpc-error'
import {type ImageMeta} from '#/state/gallery'
import {useAppviewClient, usePdsClient, useSession} from '#/state/session'
import {createSourceCidV1Blake3} from './cid'

export const PROFILE_COVER_COLLECTION = 'app.rosesky.actor.profilecover'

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
      const {didDoc} = await appviewClient.call(
        com.atproto.identity.resolveDid,
        {did},
      )
      const document = didDoc as {
        service?: Array<{
          id?: string
          type?: string
          serviceEndpoint?: string
        }>
      }
      const pds = document.service?.find(
        service =>
          service.type === 'AtprotoPersonalDataServer' &&
          (service.id === '#atproto_pds' ||
            service.id?.endsWith('#atproto_pds')),
      )?.serviceEndpoint
      if (!pds) return undefined

      const client = createServiceClient(pds)
      const result = await client
        .call(com.atproto.repo.getRecord, {
          repo: did as AtIdentifierString,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })
      if (!result) return undefined
      return {
        record: result.value as unknown as ProfileCoverRecord,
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

      const desktopBannerCid = String(desktopUpload.blob.ref)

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
          repo: currentAccount.did,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })

      await pdsClient.call(com.atproto.repo.putRecord, {
        repo: currentAccount.did as AtIdentifierString,
        collection: PROFILE_COVER_COLLECTION,
        rkey: 'self',
        record,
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
      const existing = await pdsClient
        .call(com.atproto.repo.getRecord, {
          repo: currentAccount.did,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })
      if (!existing) return
      await pdsClient.call(com.atproto.repo.deleteRecord, {
        repo: currentAccount.did,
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
  url.searchParams.set('cid', String(blob.ref))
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
        resolve(new Uint8Array(xhr.response as ArrayBuffer))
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
