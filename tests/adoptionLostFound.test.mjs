import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  ADOPTION_SPECIES_OPTIONS,
  SAFETY_REPORT_REASONS,
  attachDistancesToAdoptionListings,
  buildAdoptionApplicationId,
  buildSafetyReportId,
  canApplicantWithdrawApplication,
  canTransitionAdoptionApplicationStatus,
  canTransitionAdoptionListingStatus,
  canTransitionLostFoundStatus,
  coarsenCoordinate,
  filterAdoptionListings,
  filterLostFoundReports,
  isValidHttpsImageUrl,
  parseAdoptionApplicationDoc,
  parseAdoptionListingDoc,
  parseLostFoundReportDoc,
  validateAdoptionApplicationInput,
  validateAdoptionListingInput,
  validateLostFoundReportInput,
} = require('../.tmp-test/services/adoptionCore.js');

test('1. Adoption listing validation, HTTPS URL guard, and coordinate coarsening', () => {
  assert.equal(ADOPTION_SPECIES_OPTIONS.length, 5);
  assert.equal(coarsenCoordinate(19.281376), 19.28);
  assert.equal(isValidHttpsImageUrl('https://example.org/pet.jpg'), true);
  assert.equal(isValidHttpsImageUrl('http://insecure.org/pet.jpg'), false);
  assert.equal(isValidHttpsImageUrl('file:///local/pet.jpg'), false);

  assert.equal(
    validateAdoptionListingInput({
      petName: 'A',
      species: 'Dog',
      ageLabel: '1 yr',
      description: 'Friendly puppy',
      adoptionRequirements: 'Indoor home check',
      areaLabel: 'Borivali',
    }).valid,
    false
  );

  assert.deepEqual(
    validateAdoptionListingInput({
      petName: 'Coco',
      species: 'Dog',
      ageLabel: '8 months',
      description: 'Playful vaccinated indie pup looking for a loving home.',
      adoptionRequirements: 'House visit and vaccination follow-up',
      areaLabel: 'Mira Road',
      externalImageUrl: 'https://example.org/coco.jpg',
    }),
    { valid: true }
  );
});

test('2. Adoption application transitions, withdrawal, and duplicate ID prevention', () => {
  assert.equal(buildAdoptionApplicationId('adopt-1', 'uid-9'), 'adopt-1_uid-9');
  assert.equal(
    validateAdoptionApplicationInput({
      experienceText: 'Too short',
      carePlanText: 'Proper daily meals and vet visits',
      householdSummary: 'Apartment',
    }).valid,
    false
  );

  assert.equal(canApplicantWithdrawApplication('SUBMITTED'), true);
  assert.equal(canApplicantWithdrawApplication('UNDER_REVIEW'), true);
  assert.equal(canApplicantWithdrawApplication('APPROVED'), false);

  assert.equal(
    canTransitionAdoptionApplicationStatus('SUBMITTED', 'UNDER_REVIEW', 'owner'),
    true
  );
  assert.equal(
    canTransitionAdoptionApplicationStatus('SUBMITTED', 'WITHDRAWN', 'owner'),
    false
  );
  assert.equal(
    canTransitionAdoptionApplicationStatus('REJECTED', 'APPROVED', 'owner'),
    false
  );
  assert.equal(
    canTransitionAdoptionApplicationStatus('UNDER_REVIEW', 'WITHDRAWN', 'applicant'),
    true
  );
  assert.equal(
    canTransitionAdoptionListingStatus('AVAILABLE', 'ADOPTED'),
    true
  );
  assert.equal(
    canTransitionAdoptionListingStatus('CLOSED', 'AVAILABLE'),
    false
  );
});

test('3. Adoption parsing, filtering by species/age/gender/size/area, and distance attachment', () => {
  const dog = parseAdoptionListingDoc('a1', {
    ownerUid: 'u1',
    ownerName: 'Rescue Mumbai',
    isOrganization: true,
    organizationName: 'Paws Rescue',
    petName: 'Simba',
    species: 'Dog',
    breed: 'Indie',
    ageLabel: '1 year',
    ageGroup: 'Young',
    gender: 'Male',
    size: 'Medium',
    description: 'Gentle and house-trained.',
    adoptionRequirements: 'Family visit required',
    areaLabel: 'Borivali',
    latitude: 19.23,
    longitude: 72.85,
    status: 'AVAILABLE',
    verificationStatus: 'UNVERIFIED',
    moderationStatus: 'active',
    createdAt: '2026-05-01T10:00:00.000Z',
  });
  const blockedCat = parseAdoptionListingDoc('a2', {
    ownerUid: 'u-blocked',
    ownerName: 'Spam',
    petName: 'Hidden',
    species: 'Cat',
    ageLabel: '2 years',
    description: 'Should not appear',
    areaLabel: 'Thane',
    status: 'AVAILABLE',
    moderationStatus: 'active',
    createdAt: '2026-05-02T10:00:00.000Z',
  });
  assert.ok(dog);
  assert.ok(blockedCat);

  const withDistances = attachDistancesToAdoptionListings([dog, blockedCat], {
    latitude: 19.28,
    longitude: 72.86,
  });
  assert.equal(typeof withDistances[0].distanceKm, 'number');

  const filtered = filterAdoptionListings(withDistances, {
    query: 'simba',
    species: 'Dog',
    ageGroup: 'Young',
    gender: 'Male',
    size: 'Medium',
    areaQuery: 'Borivali',
    blockedUids: new Set(['u-blocked']),
  });
  assert.deepEqual(
    filtered.map((item) => item.id),
    ['a1']
  );

  const parsedApp = parseAdoptionApplicationDoc('a1_u2', {
    listingId: 'a1',
    listingOwnerUid: 'u1',
    applicantUid: 'u2',
    status: 'SUBMITTED',
    experienceText: 'Owned dogs for 6 years',
    carePlanText: 'Daily walks and regular vet visits',
    householdSummary: '2 adults in apartment',
  });
  assert.ok(parsedApp);
});

test('4. Lost & Found report validation, phone privacy consent, status transitions, and filtering', () => {
  assert.equal(
    validateLostFoundReportInput({
      reportType: 'LOST PET',
      species: 'Dog',
      identifyingCharacteristics: 'Brown collar and white paws',
      eventDate: '2026-05-10',
      areaLabel: 'Andheri West',
      description: 'Slipped leash near station road at evening.',
      contactPreference: 'consent_phone',
      consentedPhone: '12',
    }).valid,
    false
  );

  const parsedInApp = parseLostFoundReportDoc('lf-1', {
    reportType: 'FOUND PET',
    ownerUid: 'u5',
    ownerName: 'Riya',
    species: 'Cat',
    identifyingCharacteristics: 'Ginger tabby with blue collar',
    eventDate: '2026-05-12',
    areaLabel: 'Andheri',
    description: 'Found safe near market lane.',
    contactPreference: 'in_app',
    consentedPhone: '+919999999999',
    status: 'ACTIVE',
    moderationStatus: 'active',
  });
  assert.ok(parsedInApp);
  assert.equal(parsedInApp.consentedPhone, null);

  assert.equal(canTransitionLostFoundStatus('ACTIVE', 'REUNITED'), true);
  assert.equal(canTransitionLostFoundStatus('REUNITED', 'ACTIVE'), false);

  const filtered = filterLostFoundReports([parsedInApp], {
    reportType: 'FOUND PET',
    species: 'Cat',
    query: 'ginger',
    areaQuery: 'Andheri',
    dateAfter: '2026-05-10',
    blockedUids: new Set(),
  });
  assert.equal(filtered.length, 1);
});

test('5. Safety report IDs and firestore.rules cover all Phase 6 security constraints', () => {
  assert.equal(SAFETY_REPORT_REASONS.length, 7);
  assert.equal(
    buildSafetyReportId('adoption_listing', 'a1', 'u3'),
    'adoption_listing_a1_u3'
  );

  const rulesText = fs.readFileSync(
    path.join(process.cwd(), 'firestore.rules'),
    'utf8'
  );
  const requiredPaths = [
    'adoptionListings/{listingId}',
    'adoptionApplications/{applicationId}',
    'lostFoundReports/{reportId}',
    'listingReports/{reportId}',
    'verificationRequests/{requestId}',
    'adoptionNotifications/{notificationId}',
  ];
  for (const pathMatch of requiredPaths) {
    assert.equal(
      rulesText.includes(pathMatch),
      true,
      `Missing Firestore rule for ${pathMatch}`
    );
  }

  assert.equal(
    rulesText.includes("request.resource.data.verificationStatus == 'UNVERIFIED'"),
    true
  );
  assert.equal(
    rulesText.includes('isOwner(resource.data.applicantUid) || isOwner(resource.data.listingOwnerUid)'),
    true
  );
  assert.equal(
    rulesText.includes("request.resource.data.status == 'PENDING_VERIFICATION'"),
    true
  );
  assert.equal(rulesText.includes('allow read, write: if true'), false);
});
