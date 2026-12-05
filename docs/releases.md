# 🌈 Rosesky releases

This repository publishes two first-party distribution targets:

- Web: <https://danimesq.github.io/rosesky/>
- Android APK: GitHub Releases, built from version tags such as `v1.140.0`

The workflows are deliberately separate from the inherited Bluesky S3, EAS Update, and Google Play workflows. Those upstream workflows retain repository-owner guards and are not Rosesky release automation.

## 🌐 GitHub Pages

After merging the Pages workflow, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.

The workflow:

1. Builds the Expo web bundle with `ROSESKY_WEB_BASE_URL=/rosesky`.
2. Keeps the existing `pnpm build-web` post-processing, including font-path repair.
3. Adds `404.html` as an SPA fallback and `.nojekyll` for Expo's underscore-prefixed assets.
4. Deploys only from `main`. Pull requests build the same site path but do not publish it.

The site URL is the repository project page, so the `/rosesky` base path is required.

## 🤖 One-time Expo / EAS setup

Rosesky no longer points at the Bluesky-owned EAS project. Create a project under the Expo account that will own Rosesky:

```sh
eas login
eas init
```

Because the project uses a dynamic `app.config.js`, keep the generated project UUID and provide it as `EXPO_PROJECT_ID` when invoking EAS. Add the same UUID as a GitHub Actions repository **variable** named `EXPO_PROJECT_ID`.

Before the first non-interactive CI release, run one interactive Android build locally so EAS can finish project setup and create the Android signing keystore:

```sh
EXPO_PROJECT_ID="<your-project-uuid>" eas build --platform android --profile release-apk
```

When prompted, generate a new keystore for Rosesky. Do not reuse Bluesky's credentials.

Add the following GitHub Actions configuration:

| Type | Name | Value |
|---|---|---|
| Secret | `EXPO_TOKEN` | An access token from the Rosesky-owning Expo account |
| Variable | `EXPO_PROJECT_ID` | The UUID of the Rosesky EAS project |
| Variable | `ROSESKY_ASSETS_CLEARED` | Set to `true` only after the inherited assets below have been replaced or separately licensed |

Never paste the Expo token into chat, source files, or commits.

The first release profile builds a signed, internally distributed APK. It does not submit to Google Play and does not use Bluesky's EAS project, OTA URL, or signing certificate. EAS Update remains disabled until Rosesky has its own update URL and signing setup.

Firebase is not configured in this repository because `google-services.json` is intentionally ignored and absent. The APK can be built without that file, but remote push notifications will not be configured until Rosesky has its own Firebase project and Android config.

## 📦 Creating a release

The Android workflow runs when a tag matching the current `package.json` version is pushed. For example, when the package version is `1.140.0`:

```sh
git tag v1.140.0
git push origin v1.140.0
```

The workflow validates that the tag points at the checked-out commit and exactly matches `v<package.json version>`, requests an EAS Android APK build, downloads the resulting APK, and attaches it to a GitHub Release. Re-running the workflow for an existing release replaces the APK asset.

A tag with a different version is rejected. Bump `package.json` as part of the release commit before creating the next tag.

## ⚖️ Required asset clearance before public distribution

The repository's [ASSETS.md](../ASSETS.md) explicitly says that several inherited assets are **not** covered by the MIT license and cannot be sublicensed by Bluesky to forks. This includes the commissioned splash illustration, the app icons and logos, the favicon, and the licensed UI icon system.

Both public publishing workflows stop unless the repository variable `ROSESKY_ASSETS_CLEARED` is exactly `true`. Replace the affected assets with Rosesky-owned or permissively licensed alternatives, or obtain the necessary rights, before setting that variable. The variable is an explicit maintainer attestation; it does not itself grant any rights.

The Android workflow creates public GitHub Releases. The Pages workflow publishes the web app. Do not bypass the asset gate to distribute the inherited Bluesky artwork or marks.

## 🧭 Release boundaries and follow-up work

- The Android application ID is `app.rosesky`; Android package identity is intentionally separate from the inherited iOS bundle identifier.
- Push notifications need a Rosesky-owned Firebase configuration.
- EAS Update is intentionally off until a Rosesky-owned update endpoint and signing setup exist.
- Sentry upload and telemetry are not configured for Rosesky in this release pipeline.
- GitHub Pages hosts static files only. Any future server-side routes, API endpoints, or Go services need a separate host.
