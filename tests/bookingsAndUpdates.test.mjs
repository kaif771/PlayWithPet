import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  calculateReviewSummaryFromReviews,
  canTransitionBookingStatus,
  canUserCancelBooking,
  parseServiceBookingDocument,
  partitionBookings,
  validateBookingSubmission,
  validateReviewInput,
} = require('../.tmp-test/services/serviceDiscoveryCore.js');
const {
  compareSemver,
  evaluateUpdateAvailability,
  normalizeSemver,
  parseGitHubReleasePayload,
} = require('../.tmp-test/services/appUpdateCore.js');

function makeVerifiedProvider(overrides = {}) {
  return {
    id: 'prov-vet-1',
    name: 'Happy Paws Vet',
    categoryId: 'veterinary-clinics',
    categoryLabel: 'Veterinary Clinics',
    description: 'Full clinic care',
    profileImageUrl: null,
    phone: '+91 98200 11111',
    email: null,
    website: null,
    openingHours: '9am-7pm',
    servicesOffered: ['Consultation', 'Vaccination'],
    location: {
      address: 'Mira Road East',
      areaLabel: 'Mira Road',
      city: 'Thane',
      latitude: 19.2813,
      longitude: 72.8685,
    },
    isActive: true,
    featured: false,
    verificationStatus: 'VERIFIED',
    bookingEnabled: true,
    availableSlots: ['10:00', '16:00'],
    reviewSummary: null,
    distanceKm: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

test('validateReviewInput rejects invalid ratings, short comments, and missing booking IDs', () => {
  assert.equal(validateReviewInput({ rating: 0, comment: 'Great care!', bookingId: 'b1' }).valid, false);
  assert.equal(validateReviewInput({ rating: 6, comment: 'Great care!', bookingId: 'b1' }).valid, false);
  assert.equal(validateReviewInput({ rating: 4.5, comment: 'Great care!', bookingId: 'b1' }).valid, false);
  assert.equal(validateReviewInput({ rating: 5, comment: 'Ok', bookingId: 'b1' }).valid, false);
  assert.equal(validateReviewInput({ rating: 5, comment: 'Great care!', bookingId: '' }).valid, false);

  assert.deepEqual(
    validateReviewInput({ rating: 5, comment: 'Very caring vet!', bookingId: 'bk-123' }),
    { valid: true }
  );
});

test('calculateReviewSummaryFromReviews computes genuine average rating or null when empty', () => {
  assert.equal(calculateReviewSummaryFromReviews([]), null);

  const summary = calculateReviewSummaryFromReviews([
    {
      id: 'rev-1',
      providerId: 'p1',
      providerName: 'Clinic',
      bookingId: 'b1',
      authorUid: 'u1',
      authorName: 'A',
      rating: 5,
      comment: 'Great',
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-02-01T00:00:00.000Z',
    },
    {
      id: 'rev-2',
      providerId: 'p1',
      providerName: 'Clinic',
      bookingId: 'b2',
      authorUid: 'u2',
      authorName: 'B',
      rating: 4,
      comment: 'Good',
      createdAt: '2026-02-02T00:00:00.000Z',
      updatedAt: '2026-02-02T00:00:00.000Z',
    },
  ]);
  assert.deepEqual(summary, { averageRating: 4.5, reviewCount: 2 });
});

test('validateBookingSubmission enforces provider readiness, future slot, and duplicate prevention', () => {
  const provider = makeVerifiedProvider();
  const nowDate = new Date(2026, 4, 1, 9, 0, 0);

  // Disabled provider
  assert.equal(
    validateBookingSubmission({
      provider: makeVerifiedProvider({ bookingEnabled: false }),
      petId: 'pet-1',
      petName: 'Bruno',
      serviceName: 'Consultation',
      requestedDate: '2026-05-10',
      requestedTime: '10:00',
      existingBookings: [],
      nowDate,
    }).valid,
    false
  );

  // Unverified provider
  assert.equal(
    validateBookingSubmission({
      provider: makeVerifiedProvider({ verificationStatus: 'UNVERIFIED' }),
      petId: 'pet-1',
      petName: 'Bruno',
      serviceName: 'Consultation',
      requestedDate: '2026-05-10',
      requestedTime: '10:00',
      existingBookings: [],
      nowDate,
    }).valid,
    false
  );

  // Past date
  assert.equal(
    validateBookingSubmission({
      provider,
      petId: 'pet-1',
      petName: 'Bruno',
      serviceName: 'Consultation',
      requestedDate: '2026-04-30',
      requestedTime: '10:00',
      existingBookings: [],
      nowDate,
    }).valid,
    false
  );

  // Duplicate active booking rejected
  const existing = [
    {
      id: 'bk-1',
      providerId: provider.id,
      providerName: provider.name,
      providerCategoryLabel: provider.categoryLabel,
      ownerUid: 'user-1',
      petSummary: { petId: 'pet-1', petName: 'Bruno', species: 'Dog', breed: 'Labrador' },
      serviceName: 'Consultation',
      requestedDate: '2026-05-10',
      requestedTime: '10:00',
      notes: null,
      status: 'PENDING',
      rejectionReason: null,
      createdAt: '2026-05-01T09:00:00.000Z',
      updatedAt: '2026-05-01T09:00:00.000Z',
    },
  ];
  assert.equal(
    validateBookingSubmission({
      provider,
      petId: 'pet-1',
      petName: 'Bruno',
      serviceName: 'Consultation',
      requestedDate: '2026-05-10',
      requestedTime: '10:00',
      existingBookings: existing,
      nowDate,
    }).valid,
    false
  );

  // Cancelled previous booking does not block rebooking
  const cancelledExisting = [{ ...existing[0], status: 'CANCELLED' }];
  assert.deepEqual(
    validateBookingSubmission({
      provider,
      petId: 'pet-1',
      petName: 'Bruno',
      serviceName: 'Consultation',
      requestedDate: '2026-05-10',
      requestedTime: '10:00',
      existingBookings: cancelledExisting,
      nowDate,
    }),
    { valid: true }
  );
});

test('booking status transitions enforce owner vs provider privileges', () => {
  assert.equal(canUserCancelBooking('PENDING'), true);
  assert.equal(canUserCancelBooking('CONFIRMED'), true);
  assert.equal(canUserCancelBooking('COMPLETED'), false);
  assert.equal(canUserCancelBooking('REJECTED'), false);

  assert.equal(canTransitionBookingStatus('PENDING', 'CANCELLED', 'owner'), true);
  assert.equal(canTransitionBookingStatus('PENDING', 'CONFIRMED', 'owner'), false);
  assert.equal(canTransitionBookingStatus('PENDING', 'COMPLETED', 'owner'), false);
  assert.equal(canTransitionBookingStatus('PENDING', 'CONFIRMED', 'provider'), true);
  assert.equal(canTransitionBookingStatus('CONFIRMED', 'COMPLETED', 'provider'), true);
  assert.equal(canTransitionBookingStatus('CANCELLED', 'CONFIRMED', 'provider'), false);
});

test('parseServiceBookingDocument and partitionBookings preserve minimal petSummary', () => {
  const parsed = parseServiceBookingDocument('bk-101', {
    providerId: 'prov-1',
    providerName: 'Happy Paws',
    ownerUid: 'uid-99',
    petSummary: {
      petId: 'pet-5',
      petName: 'Milo',
      species: 'Cat',
      breed: 'Siamese',
    },
    serviceName: 'Grooming',
    requestedDate: '2026-06-15',
    requestedTime: '14:30',
    status: 'CONFIRMED',
  });
  assert.ok(parsed);
  assert.deepEqual(parsed.petSummary, {
    petId: 'pet-5',
    petName: 'Milo',
    species: 'Cat',
    breed: 'Siamese',
  });

  const pastItem = parseServiceBookingDocument('bk-100', {
    providerId: 'prov-1',
    providerName: 'Happy Paws',
    ownerUid: 'uid-99',
    petSummary: { petId: 'pet-5', petName: 'Milo', species: 'Cat', breed: '' },
    serviceName: 'Grooming',
    requestedDate: '2026-05-01',
    requestedTime: '10:00',
    status: 'COMPLETED',
  });

  const split = partitionBookings([parsed, pastItem], '2026-05-10');
  assert.equal(split.upcoming.length, 1);
  assert.equal(split.upcoming[0].id, 'bk-101');
  assert.equal(split.past.length, 1);
  assert.equal(split.past[0].id, 'bk-100');
});

test('firestore.rules enforces Phase 4 provider, booking, and verified review restrictions', () => {
  const rulesText = fs.readFileSync(
    path.join(process.cwd(), 'firestore.rules'),
    'utf8'
  );

  assert.equal(rulesText.includes('serviceProviders/{providerId}'), true);
  assert.equal(rulesText.includes('serviceCategories/{categoryId}'), true);
  assert.equal(rulesText.includes('providerReviews/{reviewId}'), true);
  assert.equal(rulesText.includes('serviceBookings/{bookingId}'), true);
  assert.equal(rulesText.includes("request.resource.data.status == 'PENDING'"), true);
  assert.equal(rulesText.includes("request.resource.data.status == 'CANCELLED'"), true);
  assert.equal(rulesText.includes("data.status == 'COMPLETED'"), true);
  assert.equal(rulesText.includes('allow write: if true'), false);
});

test('appUpdateCore parses GitHub Releases semver and ignores drafts/prereleases', () => {
  assert.equal(normalizeSemver('v1.2.3'), '1.2.3');
  assert.equal(normalizeSemver('invalid'), null);
  assert.equal(compareSemver('1.2.0', '1.1.0'), 1);
  assert.equal(compareSemver('1.1.0', '1.1.0'), 0);
  assert.equal(compareSemver('1.0.9', '1.1.0'), -1);

  assert.equal(
    parseGitHubReleasePayload({ draft: true, tag_name: 'v2.0.0', assets: [] }),
    null
  );
  assert.equal(
    parseGitHubReleasePayload({ prerelease: true, tag_name: 'v2.0.0', assets: [] }),
    null
  );

  const parsed = parseGitHubReleasePayload({
    tag_name: 'v1.2.0',
    name: 'PlayWithPet 1.2.0',
    body: 'Added Local Pet Services & Bookings',
    draft: false,
    prerelease: false,
    html_url: 'https://github.com/kaif771/PlayWithPet/releases/tag/v1.2.0',
    assets: [
      {
        name: 'PlayWithPet-v1.2.0.apk',
        browser_download_url:
          'https://github.com/kaif771/PlayWithPet/releases/download/v1.2.0/PlayWithPet-v1.2.0.apk',
        size: 42000000,
      },
    ],
  });
  assert.ok(parsed);
  assert.equal(parsed.version, '1.2.0');
  assert.equal(parsed.apkAssetName, 'PlayWithPet-v1.2.0.apk');

  const avail = evaluateUpdateAvailability('1.1.0', parsed);
  assert.equal(avail.status, 'update_available');

  const upToDate = evaluateUpdateAvailability('1.2.0', parsed);
  assert.equal(upToDate.status, 'up_to_date');

  const noApk = evaluateUpdateAvailability('1.1.0', {
    ...parsed,
    apkAssetName: null,
    apkDownloadUrl: null,
  });
  assert.equal(noApk.status, 'no_apk_asset');
});
