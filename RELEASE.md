# DayFlow signed release candidate

The normal Dayora CI workflow builds and verifies a debug APK. A signed production candidate is built only by the manual **DayFlow Signed Release Candidate** workflow.

## Required repository secrets

In GitHub, open **Settings → Secrets and variables → Actions** and add:

- `DAYFLOW_RELEASE_KEYSTORE_BASE64` — base64-encoded owner-controlled JKS/keystore file.
- `DAYFLOW_RELEASE_STORE_PASSWORD` — keystore password.
- `DAYFLOW_RELEASE_KEY_PASSWORD` — key password.
- `DAYFLOW_RELEASE_KEY_ALIAS` — optional; defaults to `dayflow`.

Never commit a keystore, password, `key.properties`, or decoded key file. The workflow writes the decoded key to the ephemeral runner temp directory and deletes it at the end of the job.

## Run

1. Configure the secrets above.
2. Open **Actions → DayFlow Signed Release Candidate → Run workflow**.
3. Keep `Build a signed APK and AAB` enabled.
4. Inspect the workflow result and download the `dayflow-signed-release-candidate` artifact only after both signature verifications pass.

The workflow creates a signed APK and AAB candidate but does not publish a GitHub Release or upload to Google Play. Store listing, Play App Signing enrollment, privacy policy, data-safety declaration and owner approval remain separate release tasks.

## Current blocker

The repository does not yet contain owner-provided signing secrets. The workflow and Gradle guard are implemented, but a production-signed artifact cannot be generated or verified until the owner configures a keystore and the secrets above.
