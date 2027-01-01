import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  ACCOUNT_DELETION_CONFIRMATION_WORD,
  isAccountDeletionPhraseValid,
  requiresProactiveReauth,
} = require('../.tmp-test/services/accountDeletionCore.js');
const { LEGAL_CONFIG } = require('../.tmp-test/config/legal.js');

test('1. Account deletion confirmation phrase & proactive reauth threshold', () => {
  assert.equal(ACCOUNT_DELETION_CONFIRMATION_WORD, 'DELETE');
  assert.equal(isAccountDeletionPhraseValid('DELETE'), true);
  assert.equal(isAccountDeletionPhraseValid('  delete '), true);
  assert.equal(isAccountDeletionPhraseValid('DEL'), false);
  assert.equal(isAccountDeletionPhraseValid(''), false);

  const nowMs = Date.parse('2026-12-29T12:00:00.000Z');
  assert.equal(requiresProactiveReauth(null, nowMs), true);
  assert.equal(requiresProactiveReauth('2026-12-29T11:58:00.000Z', nowMs), false);
  assert.equal(requiresProactiveReauth('2026-12-29T11:50:00.000Z', nowMs), true);
});

test('2. Firestore rules permit owner self-deletion while keeping moderation logs private', () => {
  const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/users\/\{uid\}[\s\S]*allow delete: if isOwner\(uid\);/);
  assert.match(
    rules,
    /match \/communityProfiles\/\{uid\}[\s\S]*allow delete: if isOwner\(uid\);/
  );
  assert.match(
    rules,
    /match \/adoptionApplications\/\{applicationId\}[\s\S]*allow delete: if isOwner\(resource\.data\.applicantUid\);/
  );
  assert.match(
    rules,
    /match \/serviceBookings\/\{bookingId\}[\s\S]*allow delete: if isOwner\(resource\.data\.ownerUid\);/
  );
  assert.match(
    rules,
    /match \/contentReports\/\{reportId\}[\s\S]*allow read: if false;/
  );
});

test('3. Google Play production manifest, app.json, eas.json, and legal pages are compliant', () => {
  const appJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'app.json'), 'utf8')
  );
  assert.equal(appJson.expo.name, 'PlayWithPet');
  assert.equal(appJson.expo.android.package, 'com.playwithpet.app');
  assert.ok(appJson.expo.android.versionCode >= 6);
  assert.equal(
    (appJson.expo.android.permissions ?? []).includes('REQUEST_INSTALL_PACKAGES'),
    false
  );
  assert.ok(
    appJson.expo.android.blockedPermissions.includes(
      'android.permission.REQUEST_INSTALL_PACKAGES'
    )
  );
  assert.ok(
    appJson.expo.android.blockedPermissions.includes(
      'android.permission.RECORD_AUDIO'
    )
  );
  assert.ok(
    appJson.expo.android.blockedPermissions.includes(
      'android.permission.SYSTEM_ALERT_WINDOW'
    )
  );

  const easJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'eas.json'), 'utf8')
  );
  assert.equal(easJson.build.production.distribution, 'store');
  assert.equal(easJson.build.production.android.buildType, 'app-bundle');

  for (const fileName of [
    'index.html',
    'privacy-policy.html',
    'terms-of-service.html',
    'community-guidelines.html',
    'account-deletion.html',
  ]) {
    assert.equal(
      fs.existsSync(path.join(process.cwd(), 'docs', 'legal', fileName)),
      true,
      `Missing docs/legal/${fileName}`
    );
  }

  assert.equal(LEGAL_CONFIG.developerName, 'Kaif x Ahamed Studios');
  assert.equal(
    LEGAL_CONFIG.privacyPolicyUrl,
    'https://kaif-dev-agency.vercel.app/'
  );
  assert.equal(
    LEGAL_CONFIG.termsOfServiceUrl,
    'https://kaif-dev-agency.vercel.app/'
  );
  assert.equal(LEGAL_CONFIG.containsAds, false);
  assert.ok(LEGAL_CONFIG.targetAndroidApiLevel >= 36);

  const pkg = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')
  );
  assert.equal(Boolean(pkg.dependencies?.['react-native-google-mobile-ads']), false);

  const iconPath = path.join(
    process.cwd(),
    'docs',
    'play-store',
    'assets',
    'app-icon-512x512.png'
  );
  const fgPath = path.join(
    process.cwd(),
    'docs',
    'play-store',
    'assets',
    'feature-graphic-1024x500.png'
  );
  assert.equal(fs.existsSync(iconPath), true);
  assert.equal(fs.existsSync(fgPath), true);
  const iconBuf = fs.readFileSync(iconPath);
  const fgBuf = fs.readFileSync(fgPath);
  assert.ok(iconBuf.length <= 1024 * 1024);
  // PNG IHDR width/height bytes 16..24 and colorType byte 25 (6=RGBA, 2=RGB no alpha)
  assert.equal(iconBuf.readUInt32BE(16), 512);
  assert.equal(iconBuf.readUInt32BE(20), 512);
  assert.equal(iconBuf[25], 6);
  assert.equal(fgBuf.readUInt32BE(16), 1024);
  assert.equal(fgBuf.readUInt32BE(20), 500);
  assert.equal(fgBuf[25], 2);
});
