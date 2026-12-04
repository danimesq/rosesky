import {type l} from '@atproto/lex'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {upsertProfile} from '@bsky/sdk'

import {uploadBlob} from '#/lib/api'
import {isRecordNotFoundError} from '#/lib/xrpc-error'
import {usePdsClient, useSession} from '#/state/session'
import {com} from '#/lexicons'
import {createSourceCidV1Blake3} from './cid'
import type {ImageMeta} from '#/state/gallery'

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
 * Read the custom cover record for the signed-in account.
 *
 * This first client integration intentionally targets the account's own PDS.
 * Reading other actors requires resolving their DID document/PDS endpoint;
 * it must not accidentally query the viewer's PDS for somebody else's repo.
 */
export function useOwnProfileCoverQuery(enabled = true) {
  const {currentAccount} = useSession()
  const pdsClient = usePdsClient()

  return useQuery({
    queryKey: ['profile-cover', currentAccount?.did],
    enabled: enabled && !!currentAccount?.did,
    queryFn: async () => {
      if (!currentAccount) return undefined
      const result = await pdsClient
        .call(com.atproto.repo.getRecord, {
          repo: currentAccount.did,
          collection: PROFILE_COVER_COLLECTION,
          rkey: 'self',
        })
        .catch(error => {
          if (isRecordNotFoundError(error)) return undefined
          throw error
        })
      return result?.value as ProfileCoverRecord | undefined
    },
  })
}

/**
 * Uploads the untouched source and Desktop rendition, then writes the
 * standard Bluesky banner and the Rosesky-only Mobile/TV crop metadata.
 *
 * The operations are deliberately ordered so the custom record never points
 * at a source blob that has not been uploaded. The standard banner and custom
 * record are separate writes, so a failed second write is surfaced to caller.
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

      const sourceBytes = new Uint8Array(
        await (await fetch(source.path)).arrayBuffer(),
      )
      const sourceCidV1Blake3 = createSourceCidV1Blake3(sourceBytes)

      const [sourceUpload, desktopUpload, mobileUpload, tvUpload] =
        await Promise.all([
          uploadBlob(pdsClient, source.path, source.mime),
          uploadBlob(pdsClient, desktop.path, desktop.mime),
          uploadBlob(pdsClient, mobile.path, mobile.mime),
          uploadBlob(pdsClient, tv.path, tv.mime),
        ])

      // Desktop remains the standard Bluesky profile banner.
      await pdsClient.call(upsertProfile, async existing => ({
        ...(existing || {}),
        banner: desktopUpload.blob,
      }))

      const desktopBannerCid = desktopUpload.blob.ref.$link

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
        repo: currentAccount.did,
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


/** Build the public PDS blob URL for a profile-cover rendition. */
export function getProfileCoverBlobUrl(
  pdsUrl: string,
  did: string,
  blob: l.BlobRef,
): string {
  const url = new URL('/xrpc/com.atproto.sync.getBlob', pdsUrl)
  url.searchParams.set('did', did)
  url.searchParams.set('cid', blob.ref.$link)
  return url.toString()
}
