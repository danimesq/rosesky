# Peepz profile covers

This document specifies responsive profile-cover behavior for the Rosesky client.
“Peepz” is the internal feature name; it is not a separate application or
network service.

## Product contract

A user selects **one original image**. The editor creates three independent
viewports from that source:

- **Desktop:** the existing `app.bsky.actor.profile.banner` field remains
  the default and compatibility representation. No custom `desktop` field
  is introduced.
- **Mobile:** Rosesky applies a saved crop window to the original image.
- **TV:** Rosesky applies a second saved crop window to the same original.

The editor must retain the original image before any crop or resize. Changing
the source image invalidates all crop windows and requires the user to confirm
or redo them.

## Storage model

### Standard Bluesky profile record

Continue writing the Desktop rendition to
`app.bsky.actor.profile/self.banner`. It remains a normal ATProto blob with
the existing Bluesky constraints (JPEG or PNG, maximum 1,000,000 bytes).

The Desktop field is not duplicated in the custom record. The profile's
standard banner is the Desktop default for every client that understands
Bluesky profiles.

### Rosesky extension record

Use one custom record at the fixed key `self`:

```text
at://<DID>/app.rosesky.actor.profilecover/self
```

The custom record references the **original, pre-crop image** as an ATProto
blob, stores an additional IPFS-compatible CIDv1 using BLAKE3, and stores
normalized crop rectangles for Mobile and TV.

The proposed local Lexicon is
`lexicons/app/rosesky/actor/profilecover.json`. Its NSID authority is
provisional until the project confirms control of the corresponding domain
and publishes the Lexicon.

### Why two CIDs exist

The PDS-issued blob CID and the requested BLAKE3 CID serve different
purposes:

- `source.ref.$link` is the authoritative ATProto blob reference. It is
  returned by `com.atproto.repo.uploadBlob` and must be used in the record's
  `blob` field.
- `sourceCidV1Blake3` is a deterministic content identifier computed from
  the exact original file bytes. It uses CIDv1, the `raw` multicodec
  (0x55), the BLAKE3 multihash (0x1e), and base32 multibase encoding.

Do **not** substitute the BLAKE3 CID for the PDS blob reference. ATProto PDS
blob validation and lifecycle management use the PDS-issued blob reference.

A CID is a content identifier, not a promise that the content is available
from the public IPFS network. The original remains hosted as a blob in the
user's PDS. If public IPFS retrieval is desired later, a separate pinning or
publishing flow is required.

The BLAKE3 CID must be computed over the exact bytes uploaded as the original
blob, after any intentional metadata stripping or normalization. It must not
be computed over a preview, crop, or re-encoded derivative.

The BLAKE3 multihash code (0x1e) is currently marked draft in the Multicodec
registry. Keep the algorithm and codec explicit in the field contract, add
known test vectors, and verify library interoperability before treating these
identifiers as a permanent cross-network storage contract.

## Crop representation

Crop rectangles use integer basis points relative to the original image:

- `x` and `y`: top-left position, 0..10000.
- `width` and `height`: rectangle dimensions, 1..10000.
- The rectangle must remain inside the source image.

This avoids storing device-specific pixel coordinates. The renderer derives
the pixel rectangle from the original dimensions and normalized values.
Aspect ratios belong to the editor's viewport presets, not to the stored
source image.

The first implementation stores Mobile and TV crops only. Desktop is already
represented by the standard Bluesky banner. If a future design needs
user-adjustable Desktop crop metadata, it must remain subordinate to the
actual `app.bsky.actor.profile.banner` blob and must not create a second
Desktop image field.

## Write flow

1. Decode and validate the selected image; strip EXIF metadata and reject
   unsupported or dangerous formats.
2. Keep the sanitized original bytes unchanged for the rest of this flow.
3. Compute `sourceCidV1Blake3` from those exact bytes.
4. Upload the original bytes with `com.atproto.repo.uploadBlob`.
5. Generate the Desktop rendition, encode it as JPEG or PNG, and enforce the
   standard 1 MB banner limit.
6. Upload the Desktop rendition and update `app.bsky.actor.profile/self`
   using the normal profile update path.
7. Write `app.rosesky.actor.profilecover/self` with the original ATProto blob
   reference, BLAKE3 CID, original dimensions, and Mobile/TV crop windows.

The profile and extension writes are separate repository operations, not an
atomic multi-record transaction. The client must handle partial failure and
avoid leaving crop metadata bound to a different Desktop banner. Store the
Desktop banner CID in the extension record as `desktopBannerCid`; on read,
compare it with the current standard profile banner CID. If they differ,
treat the saved crops as stale and fall back safely.

## Read and fallback behavior

1. Read the standard Bluesky profile. Display its banner as Desktop.
2. Read the Rosesky extension record directly from the account's PDS.
3. Verify that `desktopBannerCid` matches the current profile banner CID.
4. If the record is absent, unsupported, invalid, or stale, use the standard
   banner for every viewport.
5. If valid, fetch the original blob and apply the Mobile or TV crop window.

Other ATProto clients can ignore the custom record and continue to display
the standard profile banner.

## PDS validation and compatibility

The extension is not part of the official Bluesky Lexicons. Keep the local
Lexicon in the repository and validate records client-side. Until the NSID is
published and recognized by PDS validation, the client may need to use the
repository write option that disables server-side schema validation for this
custom record. Do not disable validation for standard Bluesky records.

The feature must not require a custom PDS or a Rosesky-owned media server.
PDS discovery follows the account DID document. Blob upload and record writes
target the user's own PDS.

## Implementation checklist

- [ ] Confirm and publish the NSID authority.
- [ ] Add BLAKE3 hashing and CIDv1 encoding with test vectors.
- [ ] Build the single-source, three-viewport crop editor.
- [ ] Keep Desktop mapped to the existing standard banner field.
- [ ] Upload and retain the original image as a PDS blob.
- [ ] Persist Mobile and TV crop windows and the Desktop banner CID.
- [ ] Read extension records from the account's PDS.
- [ ] Handle partial writes, stale crops, missing blobs, and unknown versions.
- [ ] Add tests for CID encoding, crop bounds, and fallback behavior.


## Initial implementation status

The current branch now contains:

- A BLAKE3-256 to CIDv1/raw/base32 helper using `@noble/hashes` and
  `multiformats`.
- Official BLAKE3 empty-input and `abc` digest/CID test vectors.
- Normalized crop validation and conversion to source-image pixel coordinates,
  with unit tests.
- A PDS read/write hook for the signed-in account. It uploads the original
  source blob and Desktop rendition, updates the standard profile banner,
  then writes the custom record with `validate: false` for the unknown custom
  Lexicon case and record-swap protection.
- The custom Lexicon registered in the repository's `lexicons.json`.

Still outstanding before this can be considered a complete feature:

- The visual crop editor and its integration into `EditProfileDialog`.
- A source-preserving picker path. The existing banner picker crops to 3:1
  before returning its image, so it cannot yet supply the untouched original.
- Reading another actor's custom record via that actor's DID-document PDS
  endpoint. The first query hook deliberately reads only the signed-in
  account's own repo.
- Rendering Mobile/TV crops in `ProfileHeader`, including a reliable
  large-screen/TV viewport policy.
- Running the repository's generated-Lexicon, typecheck, lint, and Jest suites.

The write helper is an integration primitive, not yet connected to the profile
editor UI. Do not expose it as a finished user-facing workflow until the
remaining items are implemented and tested.
