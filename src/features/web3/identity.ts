import {useQuery} from '@tanstack/react-query'
import {CID} from 'multiformats/cid'

const ENS_XYZ_SUFFIX = '.eth.xyz'
const ENS_DATA_API = 'https://api.ensdata.net'

/** Map an ATProto handle like "alice.eth.xyz" to the ENS name "alice.eth". */
export function getEnsNameFromAtprotoHandle(
  handle: string,
): string | undefined {
  if (!handle.toLowerCase().endsWith(ENS_XYZ_SUFFIX)) return undefined
  return handle.slice(0, -'.xyz'.length).normalize('NFC')
}

/**
 * Extract and validate a CID from an ATProto image URL.
 * Supports both CDN paths ending in /<cid>@<format> and PDS getBlob URLs
 * carrying the CID in their query string.
 */
export function extractAtprotoBlobCid(
  imageUrl?: string | null,
): string | undefined {
  if (!imageUrl) return undefined

  try {
    const url = new URL(imageUrl)
    const pathSegment = url.pathname.split('/').filter(Boolean).at(-1)
    const candidate =
      url.searchParams.get('cid') ??
      pathSegment?.split('@', 1)[0]

    if (!candidate) return undefined
    return CID.parse(candidate).toString()
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEthereumAddress(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^0x[a-fA-F0-9]{40}$/.test(value) &&
    !/^0x0{40}$/i.test(value)
  )
}

/** Resolve an ENS name through the free, keyless ENSData HTTP API. */
export async function fetchEnsEthereumAddress(
  ensName: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const response = await fetch(
    `${ENS_DATA_API}/${encodeURIComponent(ensName)}`,
    {
      headers: {Accept: 'application/json'},
      signal,
    },
  )

  if (!response.ok) {
    throw new Error(`ENS lookup failed with HTTP ${response.status}`)
  }

  const payload: unknown = await response.json()
  return isRecord(payload) && isEthereumAddress(payload.address)
    ? payload.address
    : null
}

/**
 * ENSData documents a 72-hour cache. Avoid retrying rate-limited or unavailable
 * lookups automatically; callers can still copy the handle and DID.
 */
export function useEnsEthereumAddressForHandle(handle: string) {
  const ensName = getEnsNameFromAtprotoHandle(handle)

  return useQuery({
    queryKey: ['web3', 'ens-address', ensName],
    enabled: !!ensName,
    queryFn: ({signal}) => fetchEnsEthereumAddress(ensName!, signal),
    staleTime: 72 * 60 * 60 * 1000,
    gcTime: 72 * 60 * 60 * 1000,
    retry: false,
  })
}
