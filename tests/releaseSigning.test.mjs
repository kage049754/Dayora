import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/dayflow-release.yml', import.meta.url), 'utf8');
const gitignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');

test('release Gradle tasks refuse to produce unsigned production artifacts', () => {
  assert.match(gradle, /gradle\.taskGraph\.whenReady/);
  assert.match(gradle, /releaseRequested && !hasReleaseSigning/);
  assert.match(gradle, /DAYFLOW_RELEASE_STORE_FILE/);
  assert.match(gradle, /DAYFLOW_RELEASE_STORE_PASSWORD/);
  assert.match(gradle, /DAYFLOW_RELEASE_KEY_PASSWORD/);
});

test('manual release workflow uses repository secrets and verifies APK plus AAB signatures', () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /secrets\.DAYFLOW_RELEASE_KEYSTORE_BASE64/);
  assert.match(workflow, /secrets\.DAYFLOW_RELEASE_STORE_PASSWORD/);
  assert.match(workflow, /secrets\.DAYFLOW_RELEASE_KEY_PASSWORD/);
  assert.match(workflow, /gradle assembleRelease bundleRelease/);
  assert.match(workflow, /apksigner["']?\\s+verify --verbose/);
  assert.match(workflow, /jarsigner -verify/);
  assert.doesNotMatch(workflow, /gh release create|softprops\/action-gh-release/);
});

test('keystore and local signing configuration are excluded from version control', () => {
  assert.match(gitignore, /\*\.jks/);
  assert.match(gitignore, /\*\.keystore/);
  assert.match(gitignore, /android\/key\.properties/);
});
