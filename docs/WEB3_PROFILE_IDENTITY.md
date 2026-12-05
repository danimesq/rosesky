# Web3 profile identity

This document records the first Web3-oriented identity affordances in Rosesky.

## Profile identifiers

The profile header exposes a clipboard menu beside the handle. It can copy the
account's exact ATProto handle and DID. When the handle is an ENS-style
`.eth.xyz` alias and a public resolver returns a valid Ethereum address, the
same menu also offers that address.

The full ENS name is derived by removing only the trailing `.xyz` from a
handle ending in `.eth.xyz`. Lookup prioritizes the full ENS name represented
by the handle, then falls back to the registrable root domain. For example,
`en.perlarosa.eth.xyz` first resolves `en.perlarosa.eth`; only if that name
has no valid address does it try `perlarosa.eth`. Handles without a
subdomain, such as `perlarosa.eth.xyz`, resolve directly as
`perlarosa.eth`. The app never infers an address from the handle text itself.

## ENS address lookup

The initial resolver is ENSData's public HTTP API:

`https://ensdata.net/{ens-name}`

It requires no API key. Rosesky validates the returned address as a
40-hex-character Ethereum address before exposing the copy action. Missing,
malformed, or unavailable results do not block copying the username or DID.

The API is a third-party service, not an ENS protocol endpoint. Rosesky
queries the full ENS name first, then tries the root domain only if the full
name has no valid address. A missing-name (404) response counts as not found;
other HTTP/network errors do not trigger a root-domain fallback. ENSData
documents a 72-hour cache and rate limiting, so Rosesky uses a 72-hour query
cache and does not automatically retry failed lookups. The lookup is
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

## Remaining before merge

The feature implementation is present in this PR, but this is **not yet merge-ready**. The following work remains and is intentionally recorded rather than hidden behind a green-looking summary.

### Code checks

- [ ] Fix the new Oxlint errors in `src/screens/Profile/Header/Handle.tsx`: use the required Lingui `msg` form for the translated label and sort the imports.
- [ ] Sort the imports in `src/screens/Profile/Header/Shell.tsx`.
- [ ] Remove unnecessary `async` declarations from five tests in `src/features/web3/identity.test.ts` (Oxlint's `typescript(require-await)`).
- [ ] Rerun Prettier, Oxlint, all test shards, and the Web bundle checks after those lint fixes. The exact Prettier output from the CI formatter has now been applied to the four files it flagged, and the temporary formatter script in `package.json` has been reverted to the repository's normal `prettier --check .`.

### CI configuration

- [ ] Provide the repository's `EXPO_TOKEN` secret to enable the PR OTA publish job. That job currently fails before publishing because the secret is absent; it is not a failure of the profile identity code.
- [ ] Configure the Claude review workflow's required Anthropic credential (API key, OAuth, or the workflow's supported federation). Its check currently fails before review because authentication is unavailable.

### Manual smoke test

- [ ] Verify the mobile profile background is portrait, profile details sit over it, and it scrolls away with the header on a real device.
- [ ] Verify username and DID copy, ENS subdomain-first lookup and root-domain fallback, and Ethereum-address copy with live resolver responses.
- [ ] Verify **Copy CID** for avatar and banner in the lightbox on web and native; confirm generic images without an ATProto blob CID do not show the action.

### Latest observed CI result

At the last completed run, the four test shards and Web bundle/browser-support check passed; iOS, Android, and Web typechecks, Lexicon verification, Go build/tests, lockfile, asset notices, and icon generation passed. The lint aggregate remained red because of the specific Oxlint errors above. The PR OTA step was blocked by the missing `EXPO_TOKEN`, and Claude review was blocked by missing Anthropic authentication. Re-run CI after the code fixes and repository secrets are available.
