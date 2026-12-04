# 🌈 Independent Client Rebrand Inventory

> **Status:** planning inventory only. This document does not change application code, protocol behavior, service routing, or deployment configuration.
>
> **Source snapshot reviewed:** upstream application, branch `main`, 2026-12-04.

## 🌈 1. Project lineage and upstream source

the rebranded client is an independently branded client derived from the Bluesky Social application. Keep this lineage documented after the product identity is separated from the Bluesky brand.

- **Original upstream source:** https://github.com/bluesky-social/social-app
- **Upstream project:** Bluesky Social App (`bluesky-social/social-app`)
- **Reviewed branch:** `main`
- **Reviewed snapshot:** 2026-12-04

Preserve the source URL, upstream attribution, Git history, applicable license text, `ASSETS.md`, and `NOTICE.md`. Do not imply the rebranded client originally authored inherited code. For upstream contributions, keep product-specific branding decisions separate from generally applicable client-rebranding guidance.

Suggested local remote convention (documentation only):

```bash
git remote rename origin client
git remote add upstream https://github.com/bluesky-social/social-app.git
git remote -v
```

## 🌈 2. Scope and non-goals

the rebranded client is a **client for the existing Bluesky network**, not a new social-network backend or protocol fork.

Preserve:
- AT Protocol compatibility, Lexicons, NSIDs, record collections, AT URIs, DIDs, handles, PDS discovery/routing, and request formats.
- Existing Bluesky account login/session flows and accounts hosted outside `bsky.social`.
- Existing Bluesky-operated PDS, AppView, chat, moderation/labeler, notification, video, GIF, link-metadata, and embed services.
- Client distribution as static web/native app artifacts without operating the rebranded client backend services.

“Serverless client” means the shipped client talks directly to existing network services. It does not mean those upstream services disappear or that the rebranded client operates replacements.

## 🌈 3. Preserve the network contract

Do not rebrand protocol/service identifiers or change endpoints merely to remove “Bluesky” from source.

### Protocol and data model
Keep `@atproto/*`, `@bsky/sdk`, `lexicons.json`, generated Lexicon types, schemas under `lexicons/`, namespaces such as `app.bsky.*`, `chat.bsky.*`, `com.atproto.*`, `tools.ozone.*`, collection names, `at://`, `did:plc`, `did:web`, handles, PDS DID documents, PLC resolution, and routing headers/service IDs such as `atproto-proxy`, `atproto-accept-labelers`, `#bsky_appview`, `#bsky_chat`, `#atproto_labeler`, and `#bsky_notif`.

### Existing service endpoints
Preserve current upstream destinations unless a separately reviewed compatibility change is proposed:

| Purpose | Existing service |
| --- | --- |
| Default account/login | `https://bsky.social` |
| Public AppView client | `https://public.api.bsky.app` |
| Public AppView | `https://api.bsky.app` |
| Chat | `https://api.bsky.chat` |
| Video | `https://video.bsky.app` |
| GIF search/media | `https://gifs.bsky.app` |
| Post embeds | `https://embed.bsky.app` |
| Link metadata/favicon proxy | `https://cardyb.bsky.app` |
| DID PLC directory | `https://plc.directory` |

Review `src/lib/constants.ts`, `src/env/common.ts`, `src/state/session/clients.ts`, `src/state/session/session-core.ts`, and `src/state/queries/pds-detection.ts`. Keep service constants, feed-generator AT URIs/DIDs, and proxy IDs intact. Environment names such as `EXPO_PUBLIC_BLUESKY_PROXY_DID` are upstream routing interfaces and may remain.

## 🌈 4. Application identity and native identifiers

Primary source: `app.config.js`. Review all Expo fields/plugins identifying the shipped app:

| Current surface | the rebranded client action |
| --- | --- |
| `expo.name` (`Bluesky`) | Set display name to the rebranded client |
| `expo.slug` (`bluesky`) | Choose a new client-specific slug |
| `expo.scheme` (`bluesky`) | Define scheme and update parsers/tests |
| `expo.owner` (`blueskysocial`) | Use the new publisher account |
| iOS bundle ID `xyz.blueskyweb.app` | Choose independently owned ID |
| Android package `xyz.blueskyweb.app` | Choose independently owned ID |
| `CFBundleSpokenName` (`Blue Sky`) | Change to the rebranded client |
| App Group `group.app.bsky` | Create the rebranded client group and update extensions |
| EAS project/owner, OTA URL/signing | Use a project and credentials owned by the new publisher or disable OTA |
| Sentry release identity | Use the rebranded client project or disable upload/telemetry |

Check generated native projects, config plugins, entitlements, extension Info.plists, widgets, Android manifests, and build profiles. Treat Expo config/plugins as source of truth rather than hand-editing generated output.

### Associated domains and incoming links
Existing configuration includes Bluesky domains (`bsky.app`, `staging.bsky.app`, `bsky.social`). A new app ID is not automatically authorized by existing domain association files. Choose a the rebranded client domain, publish Apple App Site Association and Android Digital Asset Links on domains the rebranded client controls, and update iOS/Android/App Clip configuration together. Keep parsing/opening Bluesky URLs; opening a URL in-app is distinct from claiming OS-verified links for `bsky.app`. Do not confuse account/PDS endpoints with associated-domain claims.

## 🌈 5. Brand artwork, icons, and fonts

Use `ASSETS.md` as the licensing source of truth. The source-code MIT license does not automatically grant rights to every asset.

Replace or remove Bluesky-licensed product artwork before shipping the rebranded client:
- `assets/illustrations/`, `assets/icons/ui/`, `assets/app-icons/`, `assets/favicon.png`, `assets/logo.png`, Android foreground/monochrome/notification icons, and `assets/splash/`.
- `assets/default-avatar.png`.
- Inline logo paths in `src/view/icons/Logo.tsx`, `Logomark.tsx`, `LogomarkWithType.tsx`, and `Logotype.tsx`.
- Bluesky brand assets in `assets/icons/brands/`.

Review `assets/kawaii.png`, `assets/kawaii_smol.png`, and `assets/images/` for third-party/community provenance and permission. Retain third-party logos only where needed and in accordance with their licenses/trademark rules. Regenerate `assets/nano-icons/` with `pnpm icons:generate` after source icon changes; do not hand-edit generated output. Keep compatible font licenses/notices and update `ASSETS.md`/`NOTICE.md`.

## 🌈 6. User-visible text and links

Classify rather than blindly replace occurrences:
- `README.md`: describe the rebranded client as an independently branded client for the Bluesky network; update official-app download/support language.
- `src/lib/constants.ts`: review `HELP_DESK_URL`, `FEEDBACK_FORM_URL`, `BSKY_DOWNLOAD_URL`, `STATUS_PAGE_URL`, `webLinks`, and `urls.website`.
- Login/onboarding, settings/about, navigation, splash, share sheet, and empty/error states in `src/screens/`, `src/view/`, and `src/components/`.
- Product strings in `src/locale/`; use the Lingui workflow, not blind edits to generated catalogs.
- App Store/Play links, privacy/terms/community guidelines, support/contact, screenshots, metadata, and release notes.

owned by the new publisher support/legal destinations should belong to the rebranded client. Upstream references may remain when identified as such. Legal/privacy statements must accurately describe the the rebranded client client and upstream services.

## 🌈 7. Native extensions, widgets, and sharing

If shipped, review:
- `modules/BlueskyClip/`
- `modules/BlueskyNSE/`
- `modules/Share-with-Bluesky/`
- `modules/TrendingTopicsWidget/`
- Related Expo plugins, config, entitlements, App Groups, identifiers, and share dialog copy.

Rename internal folders/symbols only when needed; coordinate extension bundle IDs, App Group, entitlements, display names, and host-app references. Verify push notification compatibility: a new bundle/package ID, APNs identity, or Firebase project may affect token registration/delivery. Test with the existing upstream notification service; do not add a the rebranded client push backend as a rebrand shortcut.

## 🌈 8. Analytics, feature flags, and diagnostics

Review `src/env/common.ts`, `.env.example`, `src/analytics/`, `src/logger/`, Sentry configs, GrowthBook, metrics, Bitdrift, and release/build variables. For each integration, choose to disable it, use a the rebranded client-owned project, or retain it with an explicit decision and accurate privacy disclosure. Do not alter protocol headers or session/auth behavior while changing analytics.

## 🌈 9. Web delivery and optional upstream components

The core web client can be built as a static bundle and hosted as static files, calling existing upstream services directly. A the rebranded client API server is not required.

- `bskyweb/`: optional Go web shell; if retained, review templates, canonical URLs, favicons, social cards, robots/security, support copy, CORS, and domain association.
- `bskyembed/`: separate embed implementation; consuming Bluesky embeds does not require the rebranded client to deploy it.
- `bskylink/` and `bskyogcard/`: optional upstream services, not prerequisites for a client-only rebrand.
- `Dockerfile*` and `.github/workflows/build-and-push-*`: review only for components the rebranded client intentionally deploys. Do not inherit upstream cloud accounts, buckets, registries, secrets, or deployment targets.

Internal names such as `bskyweb`, `bskyembed`, `@bsky.app/*`, and `@bsky/sdk` are not automatically user-visible branding. Renaming them is not required for the initial rebrand.

## 🌈 10. Repository metadata and attribution

Review `README.md`, `AGENTS.md`, `CLAUDE.md`, `package.json` (currently `bsky.app`), `eas.json`, `crowdin.yml`, GitHub Actions, release automation, signing, store submission, repository description/topics/website, and release metadata. Keep the upstream source URL, history, attribution, MIT text, `NOTICE.md`, and third-party notices. Do not present upstream code as the rebranded client-original.

## 🌈 11. Suggested implementation order

1. Decide canonical name, logo, primary domain, support/contact, and publisher.
2. Replace licensed/official artwork with assets the rebranded client may redistribute; regenerate icon outputs.
3. Update Expo/native IDs, scheme, App Group, extensions/widgets, signing, and links.
4. Update user-facing strings, support/legal/store links, metadata, and translations.
5. Configure the rebranded client-owned EAS/OTA, store, Firebase/APNs, and optional diagnostics; test push against existing service.
6. Choose static web hosting or optional Go shell. Do not deploy upstream backends for a client-only release.
7. Run a classified scan and verify all network behavior.

Useful source scan:

```bash
rg -n -i --hidden \
  --glob '!pnpm-lock.yaml' \
  --glob '!**/node_modules/**' \
  '(bluesky|blue sky|bsky\.app|bsky\.social|xyz\.blueskyweb\.app|group\.app\.bsky|blueskyweb|@bsky\.app)' .
```

Classify each result as **the rebranded client branding to replace**, **upstream/network identity to preserve**, **third-party attribution/license to preserve**, or **optional component not shipped**. Never use blind global replacement.

## 🌈 12. Acceptance checklist

- [ ] the rebranded client has its own name, logo, icons, splash, package/bundle IDs, scheme, and publisher.
- [ ] Redistributed artwork has compatible licenses and notices.
- [ ] Support, privacy, terms, contact, and store destinations are accurate.
- [ ] the rebranded client domain links work; existing Bluesky URLs remain usable.
- [ ] Native extensions, widgets, App Groups, and signing match the new identity.
- [ ] Existing Bluesky accounts sign in and discover/route to their current PDS.
- [ ] Timeline, profiles, search, posting, media, embeds, chat, moderation, labels, and feeds still use existing Bluesky/AT Protocol services.
