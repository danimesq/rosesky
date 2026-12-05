import {useQuery} from '@tanstack/react-query'
import {CID} from 'multiformats/cid'

const ENS_XYZ_SUFFIX = '.eth.xyz'
const ENS_DATA_API = 'https://ensdata.net'

/**
 * Map an ATProto handle like "en.alice.eth.xyz" to its full ENS name
 * ("en.alice.eth").
 */
export function getEnsNameFromAtprotoHandle(
  handle: string,
): string | undefined {
  if (!handle.toLowerCase().endsWith(ENS_XYZ_SUFFIX)) return undefined
  return handle.slice(0, -'.xyz'.length).normalize('NFC')
}

/**
 * Get the registrable ENS name for fallback from an ATProto alias. For
 * example, "en.alice.eth.xyz" falls back to "alice.eth" after checking
 * "en.alice.eth".
 */
export function getEnsRootNameFromAtprotoHandle(
  handle: string,
): string | undefined {
  const ensName = getEnsNameFromAtprotoHandle(handle)
  if (!ensName) return undefined

  const labels = ensName.split('.')
  if (labels.length < 2 || labels.at(-1)?.toLowerCase() !== 'eth') {
    return undefined
  }

  return labels.slice(-2).join('.')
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
      url.searchParams.get('cid') ?? pathSegment?.split('@', 1)[0]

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

  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error(`ENS lookup failed with HTTP ${response.status}`)
  }

  const payload: unknown = await response.json()
  return isRecord(payload) && isEthereumAddress(payload.address)
    ? payload.address
    : null
}

/**
 * Resolve the full ENS name represented by the ATProto handle first. If a
 * subdomain has no valid address, fall back to its registrable root domain.
 */
export async function resolveEnsEthereumAddressForHandle(
  handle: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const fullName = getEnsNameFromAtprotoHandle(handle)
  if (!fullName) return null

  const fullAddress = await fetchEnsEthereumAddress(fullName, signal)
  if (fullAddress) return fullAddress

  const rootName = getEnsRootNameFromAtprotoHandle(handle)
  if (!rootName || rootName === fullName) return null

  return fetchEnsEthereumAddress(rootName, signal)
}

/**
 * ENSData documents a 72-hour cache. Avoid retries on rate limits or outages.
 * lookups automatically; callers can still copy the handle and DID.
 */
export function useEnsEthereumAddressForHandle(handle: string) {
  const rootName = getEnsRootNameFromAtprotoHandle(handle)
  const fullName = getEnsNameFromAtprotoHandle(handle)

  return useQuery({
    queryKey: ['web3', 'ens-address', handle, rootName, fullName],
    enabled: !!rootName,
    queryFn: ({signal}) => resolveEnsEthereumAddressForHandle(handle, signal),
    staleTime: 72 * 60 * 60 * 1000,
    gcTime: 72 * 60 * 60 * 1000,
    retry: false,
  })
}
