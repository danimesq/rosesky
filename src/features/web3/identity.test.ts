jest.unmock('multiformats/cid')

import {
  extractAtprotoBlobCid,
  fetchEnsEthereumAddress,
  getEnsNameFromAtprotoHandle,
  getEnsRootNameFromAtprotoHandle,
  resolveEnsEthereumAddressForHandle,
} from './identity'

const VALID_CID =
  'bafkr4ifpcne3t5pzugtkaqcn5i3nzskjtpfslsnnyejlpte2spfoihzsmi'

describe('getEnsNameFromAtprotoHandle', () => {
  it('maps an .eth.xyz handle to its ENS name', () => {
    expect(getEnsNameFromAtprotoHandle('alice.eth.xyz')).toBe('alice.eth')
  })

  it('matches the suffix without case sensitivity', () => {
    expect(getEnsNameFromAtprotoHandle('Alice.ETH.XYZ')).toBe('Alice.ETH')
  })

  it('derives the root ENS domain rather than prioritizing a subdomain', () => {
    expect(
      getEnsNameFromAtprotoHandle('en.perlarosa.eth.xyz'),
    ).toBe('en.perlarosa.eth')
    expect(
      getEnsRootNameFromAtprotoHandle('en.perlarosa.eth.xyz'),
    ).toBe('perlarosa.eth')
  })

  it('uses the ENS name itself as the root when no subdomain is present', () => {
    expect(getEnsRootNameFromAtprotoHandle('perlarosa.eth.xyz')).toBe(
      'perlarosa.eth',
    )
  })

  it('does not treat ordinary handles as ENS aliases', () => {
    expect(getEnsNameFromAtprotoHandle('alice.xyz')).toBeUndefined()
    expect(getEnsNameFromAtprotoHandle('alice.eth')).toBeUndefined()
  })
})

describe('extractAtprotoBlobCid', () => {
  it('extracts and validates the CID from an ATProto CDN path', () => {
    expect(
      extractAtprotoBlobCid(
        `https://cdn.bsky.app/img/avatar/plain/did:plc:example/${VALID_CID}@jpeg`,
      ),
    ).toBe(VALID_CID)
  })

  it('extracts the CID from a PDS getBlob query parameter', () => {
    expect(
      extractAtprotoBlobCid(
        `https://pds.example/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Aexample&cid=${VALID_CID}`,
      ),
    ).toBe(VALID_CID)
  })

  it('rejects missing or malformed image URLs', () => {
    expect(extractAtprotoBlobCid(undefined)).toBeUndefined()
    expect(extractAtprotoBlobCid('not a URL')).toBeUndefined()
    expect(
      extractAtprotoBlobCid('https://cdn.bsky.app/img/avatar/invalid@jpeg'),
    ).toBeUndefined()
  })
})

describe('fetchEnsEthereumAddress', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('returns a valid Ethereum address from ENSData', async () => {
    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({address}),
    } as Response)

    await expect(fetchEnsEthereumAddress('vitalik.eth')).resolves.toBe(address)
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.ensdata.net/vitalik.eth',
      expect.objectContaining({
        headers: {Accept: 'application/json'},
      }),
    )
  })

  it('does not return malformed or missing addresses', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({address: 'not-an-address'}),
    } as Response)

    await expect(fetchEnsEthereumAddress('empty.eth')).resolves.toBeNull()
  })
})

describe('resolveEnsEthereumAddressForHandle', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('looks up the root domain before the subdomain', async () => {
    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({address}),
    } as Response)

    await expect(
      resolveEnsEthereumAddressForHandle('en.perlarosa.eth.xyz'),
    ).resolves.toBe(address)

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.ensdata.net/perlarosa.eth',
      expect.any(Object),
    )
  })

  it('falls back to the full subdomain only when the root has no address', async () => {
    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({address: null}),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({address}),
      } as Response)

    await expect(
      resolveEnsEthereumAddressForHandle('en.perlarosa.eth.xyz'),
    ).resolves.toBe(address)

    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual([
      'https://api.ensdata.net/perlarosa.eth',
      'https://api.ensdata.net/en.perlarosa.eth',
    ])
  })
})
