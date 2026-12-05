# Web3 profile identity

This document records the first Web3-oriented identity affordances in Rosesky.

## Profile identifiers

The profile header exposes a clipboard menu beside the handle. It can copy the
account's exact ATProto handle and DID. When the handle is an ENS-style
`.eth.xyz` alias and a public resolver returns a valid Ethereum address, the
same menu also offers that address.

The ENS name is derived by removing only the trailing `.xyz` from a handle
ending in `.eth.xyz`. For example, `alice.eth.xyz` resolves as
`alice.eth`. The app never infers an address from the handle text itself.

## ENS address lookup

The initial resolver is ENSData's public HTTP API:

`https://api.ensdata.net/{ens-name}`

It requires no API key. Rosesky validates the returned address as a
40-hex-character Ethereum address before exposing the copy action. Missing,
malformed, or unavailable results do not block copying the username or DID.

The API is a third-party service, not an ENS protocol endpoint. ENSData
documents a 72-hour cache and rate limiting, so Rosesky uses a 72-hour query
stale time and does not automatically retry failed lookups. The lookup is
read-only; the app does not connect a wallet, sign messages, or submit
transactions.

For a resolver based directly on ENS protocol infrastructure, the official
ENS guidance recommends the Universal Resolver and an Ethereum mainnet RPC
endpoint. That approach requires a configured RPC provider, so the public
keyless ENSData API is used for this initial client-side feature.

## Rainbow handles

Handles ending in `.eth.xyz` receive a continuously moving rainbow color
animation in profile headers and common feed author surfaces. Other handles
remain plain text. The effect respects the app's reduced-motion preference.

## Image CIDs

The profile avatar and current profile banner pass their ATProto blob CID to
the lightbox. When a valid CID can be extracted from the CDN path or PDS
`getBlob` URL, the existing image options include **Copy CID** alongside
Share and Save. Generic images without a recognized ATProto blob CID do not
show that option.

Copying a CID copies the content identifier only. It does not pin the blob,
make it public, or guarantee that the PDS will retain the image.

## Mobile profile background

On viewports narrower than 600 CSS pixels, the profile background uses a
portrait 9:16 presentation. The profile details and avatar are layered over
the background inside the same normal-flow header section. The banner does
not use the growable/sticky banner behavior on mobile, so it scrolls away with
the profile header.

The Mobile crop produced by the profile-cover editor is also 9:16. Desktop
continues using the standard Bluesky banner field, and the TV rendition
remains 16:9.
