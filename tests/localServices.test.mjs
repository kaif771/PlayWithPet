import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  SERVICE_CATEGORIES,
  attachProviderDistances,
  buildDirectionsUrl,
  calculateDistanceKm,
  filterProviders,
  formatDistanceLabel,
  formatPhoneForDialer,
  normalizeCategoryId,
  selectFeaturedProviders,
  selectNearbyProviders,
  selectRecentlyViewedProviders,
} = require('../.tmp-test/services/serviceDiscoveryCore.js');

function makeProvider(overrides = {}) {
  return {
    id: 'prov-1',
    name: 'Test Vet Clinic',
    categoryId: 'veterinary-clinics',
    categoryLabel: 'Veterinary Clinics',
    description: 'General checkups and vaccinations',
    profileImageUrl: null,
    phone: '+1 (555) 123-4567',
    email: null,
    website: null,
    openingHours: 'Mon-Sat 9am-6pm',
    servicesOffered: ['Vaccinations', 'Checkups'],
    location: {
      address: '100 Main St',
      areaLabel: 'Oakwood',
      city: 'Austin',
      latitude: 30.2672,
      longitude: -97.7431,
      serviceRadiusKm: 10,
    },
    featured: false,
    isActive: true,
    reviewSummary: null,
    distanceKm: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('1. Categories: includes all 8 required Local Pet Services categories', () => {
  const labels = SERVICE_CATEGORIES.map((c) => c.label);
  assert.deepEqual(labels, [
    'Veterinary Clinics',
    'Pet Grooming',
    'Pet Boarding',
    'Pet Training',
    'Pet Walking',
    'Pet Sitting',
    'Pet Shops',
    'Pet Emergency Services',
  ]);
  assert.equal(normalizeCategoryId('Pet Emergency Services'), 'pet-emergency-services');
  assert.equal(normalizeCategoryId('pet-walking'), 'pet-walking');
});

test('2. Empty directory: mockServices contains zero fake providers and empty list filters cleanly', () => {
  const mockFile = fs.readFileSync(
    path.join(process.cwd(), 'src', 'data', 'mockServices.ts'),
    'utf8'
  );
  assert.match(mockFile, /VERIFIED_LOCAL_SERVICES:\s*ServiceProvider\[\]\s*=\s*\[\]/);
  assert.deepEqual(filterProviders([], { categoryId: 'all', query: '' }), []);
});

test('3. Search & category filtering + Featured & Recently Viewed selectors', () => {
  const p1 = makeProvider({ id: 'p1', name: 'Oakwood Vet', featured: true });
  const p2 = makeProvider({
    id: 'p2',
    name: 'Gentle Paws Groomers',
    categoryId: 'pet-grooming',
    categoryLabel: 'Pet Grooming',
    servicesOffered: ['De-shedding'],
    featured: false,
  });
  const pInactive = makeProvider({ id: 'p3', name: 'Hidden', isActive: false });

  const list = [p1, p2, pInactive];
  assert.equal(filterProviders(list, { categoryId: 'all', query: '' }).length, 2);
  assert.equal(
    filterProviders(list, { categoryId: 'pet-grooming', query: '' }).length,
    1
  );
  assert.equal(
    filterProviders(list, { categoryId: 'all', query: 'de-shedding' })[0].id,
    'p2'
  );
  assert.deepEqual(
    selectFeaturedProviders(list).map((p) => p.id),
    ['p1']
  );
  assert.deepEqual(
    selectRecentlyViewedProviders(list, ['p2', 'p3', 'p1']).map((p) => p.id),
    ['p2', 'p1']
  );
});

test('4. Distance & Nearby selection: computes real distance only with valid GPS and falls back cleanly to manual area', () => {
  const providerWithCoords = makeProvider({
    id: 'p-coords',
    location: {
      address: '100 Main St',
      areaLabel: 'Downtown',
      city: 'Austin',
      latitude: 30.28,
      longitude: -97.74,
      serviceRadiusKm: 10,
    },
  });
  const providerNoCoords = makeProvider({
    id: 'p-area-only',
    location: {
      address: null,
      areaLabel: 'Oakwood',
      city: 'Austin',
      latitude: null,
      longitude: null,
      serviceRadiusKm: null,
    },
  });

  // Without user GPS coordinates, distance must remain null
  assert.equal(calculateDistanceKm(null, providerWithCoords.location), null);
  assert.equal(formatDistanceLabel(null), null);

  // Manual area selection filters without inventing distances
  const manualNearby = selectNearbyProviders(
    [providerWithCoords, providerNoCoords],
    { userCoordinates: null, manualAreaLabel: 'Oakwood' }
  );
  assert.deepEqual(manualNearby.map((p) => p.id), ['p-area-only']);
  assert.equal(manualNearby[0].distanceKm, null);

  // With valid user GPS coordinates, computes genuine distance & sorts nearest first
  const userCoords = { latitude: 30.2672, longitude: -97.7431 };
  const enriched = attachProviderDistances(
    [providerWithCoords, providerNoCoords],
    userCoords
  );
  assert.equal(typeof enriched[0].distanceKm, 'number');
  assert.equal(enriched[1].distanceKm, null);

  const gpsNearby = selectNearbyProviders(enriched, { userCoordinates: userCoords });
  assert.deepEqual(gpsNearby.map((p) => p.id), ['p-coords']);
});

test('5. Call & Directions URL builders + Foreground-only location permission & Firestore rules checks', () => {
  assert.equal(formatPhoneForDialer('+1 (555) 123-4567'), 'tel:+15551234567');
  assert.equal(formatPhoneForDialer('Community Info'), null);

  assert.match(
    buildDirectionsUrl({
      address: null,
      areaLabel: null,
      city: null,
      latitude: 30.2672,
      longitude: -97.7431,
      serviceRadiusKm: null,
    }),
    /30\.2672,-97\.7431/
  );
  assert.equal(
    buildDirectionsUrl({
      address: null,
      areaLabel: null,
      city: null,
      latitude: null,
      longitude: null,
      serviceRadiusKm: null,
    }),
    null
  );

  // Verify app.json disables background location
  const appJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'app.json'), 'utf8')
  );
  const locationPlugin = appJson.expo.plugins.find(
    (p) => Array.isArray(p) && p[0] === 'expo-location'
  );
  assert.ok(locationPlugin, 'expo-location plugin must be configured');
  assert.equal(locationPlugin[1].isAndroidBackgroundLocationEnabled, false);
  assert.equal(locationPlugin[1].isIosBackgroundLocationEnabled, false);

  // Verify Firestore rules isolate serviceProviders & keep private user data locked to owner
  const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/serviceProviders\/\{providerId\}/);
  assert.match(rules, /allow read: if isSignedIn\(\) && resource\.data\.isActive == true;/);
  assert.match(rules, /match \/serviceBookings\/\{bookingId\}/);
});
