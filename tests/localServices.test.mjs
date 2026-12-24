import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  DEFAULT_SEARCH_RADIUS_KM,
  MANUAL_AREA_PRESETS,
  SEARCH_RADIUS_OPTIONS_KM,
  SERVICE_CATEGORIES,
  attachProviderDistances,
  buildDirectionsUrl,
  calculateDistanceKm,
  filterProviders,
  formatDistanceLabel,
  formatPhoneForDialer,
  inferOsmCategory,
  normalizeCategoryId,
  parseNominatimPlacesPayload,
  parseOverpassPlacesPayload,
  parsePhotonPlacesPayload,
  parseServiceProviderDocument,
  parseServiceReviewDocument,
  partitionNearbyProviders,
  selectFeaturedProviders,
  selectNearbyProviders,
  selectRecentlyViewedProviders,
} = require('../.tmp-test/services/serviceDiscoveryCore.js');
const {
  mapFirestoreErrorToMessage,
} = require('../.tmp-test/services/migrationCore.js');

function makeProvider(overrides = {}) {
  return {
    id: 'prov-1',
    name: 'Test Vet Clinic',
    categoryId: 'veterinary-clinics',
    categoryLabel: 'Veterinary Clinics',
    description: 'General checkups and vaccinations',
    profileImageUrl: null,
    phone: '+91 98200 12345',
    email: null,
    website: null,
    openingHours: 'Mon-Sat 9am-6pm',
    servicesOffered: ['Vaccinations', 'Checkups'],
    location: {
      address: '100 Link Road',
      areaLabel: 'Andheri',
      city: 'Mumbai',
      latitude: 19.1197,
      longitude: 72.8464,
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

test('1. Categories & Manual Area Presets: includes all 8 categories and Mumbai presets', () => {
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
  assert.equal(
    normalizeCategoryId('Pet Emergency Services'),
    'pet-emergency-services'
  );
  assert.equal(normalizeCategoryId('pet-walking'), 'pet-walking');
  assert.deepEqual(MANUAL_AREA_PRESETS, [
    'Mira Road',
    'Borivali',
    'Andheri',
    'Thane',
    'Mumbai',
  ]);
  assert.ok(SEARCH_RADIUS_OPTIONS_KM.includes(DEFAULT_SEARCH_RADIUS_KM));
});

test('2. Valid and invalid Firestore provider & review parsing', () => {
  // Flat Firestore schema matching Task 1 fields
  const validFlat = parseServiceProviderDocument('prov-flat', {
    name: 'Mira Road Vet Care',
    category: 'Veterinary Clinics',
    description: '24/7 consultations',
    phone: '+91 22 2811 0000',
    address: 'Shop 4, Shanti Nagar',
    serviceArea: 'Mira Road',
    latitude: 19.2852,
    longitude: 72.8691,
    openingHours: '9:00 AM - 9:00 PM',
    services: ['Vaccinations', 'Surgery', ''],
    isActive: true,
    isPublished: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  });
  assert.ok(validFlat);
  assert.equal(validFlat.id, 'prov-flat');
  assert.equal(validFlat.categoryId, 'veterinary-clinics');
  assert.equal(validFlat.location.areaLabel, 'Mira Road');
  assert.equal(validFlat.location.latitude, 19.2852);
  assert.deepEqual(validFlat.servicesOffered, ['Vaccinations', 'Surgery']);

  // Partial or out-of-range coordinates must strip coords rather than fabricate distance
  const badCoords = parseServiceProviderDocument('prov-bad-coords', {
    name: 'Thane Groomers',
    category: 'Pet Grooming',
    serviceArea: 'Thane',
    latitude: 195, // invalid latitude > 90
    longitude: 72.97,
    isActive: true,
  });
  assert.ok(badCoords);
  assert.equal(badCoords.location.latitude, null);
  assert.equal(badCoords.location.longitude, null);

  // Inactive, unpublished, missing name, or invalid category must be rejected
  assert.equal(
    parseServiceProviderDocument('p-inactive', {
      name: 'Closed Clinic',
      category: 'Veterinary Clinics',
      isActive: false,
    }),
    null
  );
  assert.equal(
    parseServiceProviderDocument('p-unpub', {
      name: 'Draft Clinic',
      category: 'Veterinary Clinics',
      isActive: true,
      isPublished: false,
    }),
    null
  );
  assert.equal(
    parseServiceProviderDocument('p-noname', {
      name: '   ',
      category: 'Pet Shops',
      isActive: true,
    }),
    null
  );
  assert.equal(
    parseServiceProviderDocument('p-badcat', {
      name: 'Unknown Biz',
      category: 'Car Wash',
      isActive: true,
    }),
    null
  );

  // Review validation
  assert.equal(
    parseServiceReviewDocument('rev-bad', 'prov-flat', {
      rating: 6,
      comment: 'Too high',
      authorName: 'A',
      authorUid: 'u1',
    }),
    null
  );
  assert.ok(
    parseServiceReviewDocument('rev-ok', 'prov-flat', {
      rating: 5,
      comment: 'Very caring vet',
      authorName: 'Aditi',
      authorUid: 'u1',
    })
  );
});

test('3. Empty directory: mockServices contains zero fake providers and empty list filters cleanly', () => {
  const mockFile = fs.readFileSync(
    path.join(process.cwd(), 'src', 'data', 'mockServices.ts'),
    'utf8'
  );
  assert.match(
    mockFile,
    /VERIFIED_LOCAL_SERVICES:\s*ServiceProvider\[\]\s*=\s*\[\]/
  );
  assert.deepEqual(filterProviders([], { categoryId: 'all', query: '' }), []);
});

test('4. Search, category, and service area filters + distance sorting + Featured & Recently Viewed', () => {
  const pAndheri = makeProvider({
    id: 'p1',
    name: 'Andheri Vet Care',
    featured: true,
    distanceKm: 4.5,
  });
  const pBorivali = makeProvider({
    id: 'p2',
    name: 'Borivali Groomers',
    categoryId: 'pet-grooming',
    categoryLabel: 'Pet Grooming',
    location: {
      address: 'IC Colony',
      areaLabel: 'Borivali',
      city: 'Mumbai',
      latitude: 19.2403,
      longitude: 72.8522,
      serviceRadiusKm: 10,
    },
    servicesOffered: ['De-shedding'],
    featured: false,
    distanceKm: 1.8,
  });
  const pInactive = makeProvider({ id: 'p3', name: 'Hidden', isActive: false });

  const list = [pAndheri, pBorivali, pInactive];
  // Sorted by distance ascending when coordinates exist
  assert.deepEqual(
    filterProviders(list, { categoryId: 'all', query: '' }).map((p) => p.id),
    ['p2', 'p1']
  );
  assert.equal(
    filterProviders(list, { categoryId: 'pet-grooming', query: '' }).length,
    1
  );
  assert.equal(
    filterProviders(list, { categoryId: 'all', query: 'de-shedding' })[0].id,
    'p2'
  );
  assert.deepEqual(
    filterProviders(list, { areaLabel: 'Borivali' }).map((p) => p.id),
    ['p2']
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

test('5. Haversine distance, radius filtering, missing coordinates separation, and denied location fallback', () => {
  // User at Andheri (19.1197, 72.8464)
  const userCoords = { latitude: 19.1197, longitude: 72.8464 };

  const borivaliProvider = makeProvider({
    id: 'p-borivali',
    location: {
      address: 'IC Colony',
      areaLabel: 'Borivali',
      city: 'Mumbai',
      latitude: 19.2403,
      longitude: 72.8522,
      serviceRadiusKm: 10,
    },
  });
  const puneProvider = makeProvider({
    id: 'p-pune',
    location: {
      address: 'Koregaon Park',
      areaLabel: 'Pune',
      city: 'Pune',
      latitude: 18.5362,
      longitude: 73.894,
      serviceRadiusKm: 10,
    },
  });
  const noCoordsProvider = makeProvider({
    id: 'p-nocoords',
    location: {
      address: 'Sector 4',
      areaLabel: 'Mira Road',
      city: 'Thane',
      latitude: null,
      longitude: null,
      serviceRadiusKm: null,
    },
  });

  // Haversine distance (~13.4 km between Andheri and Borivali)
  const distKm = calculateDistanceKm(userCoords, borivaliProvider.location);
  assert.ok(distKm !== null && distKm > 10 && distKm < 18);

  // Denied/missing user location never fabricates distances
  assert.equal(calculateDistanceKm(null, borivaliProvider.location), null);
  assert.equal(formatDistanceLabel(null), null);

  // Manual area selection filters without GPS
  const manualPartition = partitionNearbyProviders(
    [borivaliProvider, noCoordsProvider],
    { userCoordinates: null, manualAreaLabel: 'Mira Road' }
  );
  assert.deepEqual(
    manualPartition.nearbyWithDistance.map((p) => p.id),
    ['p-nocoords']
  );
  assert.equal(manualPartition.nearbyWithDistance[0].distanceKm, null);

  // When GPS denied and NO manual area set, never silently substitutes a location
  const emptyLocation = selectNearbyProviders(
    [borivaliProvider, noCoordsProvider],
    { userCoordinates: null, manualAreaLabel: null }
  );
  assert.deepEqual(emptyLocation, []);

  // With GPS + 25 km radius, keeps Borivali, excludes Pune (> 100 km), and separates missing coordinates
  const enriched = attachProviderDistances(
    [puneProvider, borivaliProvider, noCoordsProvider],
    userCoords
  );
  const partition = partitionNearbyProviders(enriched, {
    userCoordinates: userCoords,
    radiusKm: 25,
  });
  assert.deepEqual(
    partition.nearbyWithDistance.map((p) => p.id),
    ['p-borivali']
  );
  assert.deepEqual(
    partition.withoutCoordinates.map((p) => p.id),
    ['p-nocoords']
  );
});

test('6. Call/Directions guards, Firestore permission errors, rules, and foreground-only location config', () => {
  assert.equal(formatPhoneForDialer('+91 98200 12345'), 'tel:+919820012345');
  assert.equal(formatPhoneForDialer('Not a phone'), null);

  assert.match(
    buildDirectionsUrl({
      address: null,
      areaLabel: null,
      city: null,
      latitude: 19.1197,
      longitude: 72.8464,
      serviceRadiusKm: null,
    }),
    /19\.1197,72\.8464/
  );
  assert.equal(
    buildDirectionsUrl({
      address: null,
      areaLabel: 'Mira Road',
      city: null,
      latitude: null,
      longitude: null,
      serviceRadiusKm: null,
    }),
    null
  );

  // Firestore permission & offline error mapping
  const permErr = Object.assign(new Error('Missing or insufficient permissions'), {
    code: 'permission-denied',
  });
  assert.match(mapFirestoreErrorToMessage(permErr), /permission denied/i);

  const offlineErr = Object.assign(new Error('Client is offline'), {
    code: 'unavailable',
  });
  assert.match(mapFirestoreErrorToMessage(offlineErr), /offline|unreachable/i);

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

  // Verify locationService.ts has no continuous tracking watcher
  const locSvc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'services', 'locationService.ts'),
    'utf8'
  );
  assert.equal(locSvc.includes('watchPositionAsync'), false);
  assert.equal(locSvc.includes('requestBackgroundPermissionsAsync'), false);

  // Verify Firestore rules isolate serviceProviders & keep private user data locked
  const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/serviceProviders\/\{providerId\}/);
  assert.match(rules, /allow get:/);
  assert.match(rules, /allow list:\s*if isSignedIn\(\)\s+&& resource\.data\.isActive == true;/);
  assert.match(rules, /resource\.data\.isActive == true/);
  assert.match(rules, /!?\('isPublished' in resource\.data\)/);
  assert.match(rules, /allow create, update, delete: if false;/);
});

test('7. Global OpenStreetMap Overpass parser & category mapping', () => {
  assert.equal(inferOsmCategory({ amenity: 'veterinary' }), 'veterinary-clinics');
  assert.equal(
    inferOsmCategory({ amenity: 'veterinary', emergency: 'yes' }),
    'pet-emergency-services'
  );
  assert.equal(inferOsmCategory({ shop: 'pet_grooming' }), 'pet-grooming');
  assert.equal(inferOsmCategory({ shop: 'pet' }), 'pet-shops');
  assert.equal(inferOsmCategory({ amenity: 'animal_boarding' }), 'pet-boarding');

  const parsed = parseOverpassPlacesPayload(
    {
      elements: [
        {
          type: 'node',
          id: 1001,
          lat: 19.2307,
          lon: 72.8567,
          tags: {
            name: 'Borivali Vet Care',
            amenity: 'veterinary',
            'addr:street': 'SV Road',
            'addr:suburb': 'Borivali West',
            'addr:city': 'Mumbai',
            phone: '+91 22 2890 1111',
            opening_hours: 'Mo-Sa 09:00-21:00',
          },
        },
        {
          type: 'way',
          id: 2002,
          center: { lat: 51.5074, lon: -0.1278 },
          tags: {
            name: 'London Tails Groomers',
            shop: 'pet_grooming',
          },
        },
        {
          type: 'node',
          id: 3003,
          lat: 35.6762,
          lon: 139.6503,
          tags: {
            amenity: 'veterinary',
          },
        },
      ],
    },
    'London'
  );

  // Unnamed entry (id 3003) is skipped
  assert.equal(parsed.length, 2);

  const vet = parsed[0];
  assert.equal(vet.id, 'osm-node-1001');
  assert.equal(vet.categoryId, 'veterinary-clinics');
  assert.equal(vet.source, 'osm');
  assert.equal(vet.verificationStatus, 'PENDING');
  assert.equal(vet.bookingEnabled, false);
  assert.equal(vet.reviewSummary, null);
  assert.equal(vet.phone, '+91 22 2890 1111');
  assert.equal(vet.location.address, 'SV Road, Borivali West, Mumbai');

  const groomer = parsed[1];
  assert.equal(groomer.id, 'osm-way-2002');
  assert.equal(groomer.categoryId, 'pet-grooming');
  assert.equal(groomer.phone, null);
  assert.equal(groomer.openingHours, null);
  assert.equal(groomer.location.areaLabel, 'London');
  assert.equal(groomer.location.latitude, 51.5074);
  assert.equal(groomer.location.longitude, -0.1278);

  const photonParsed = parsePhotonPlacesPayload(
    {
      features: [
        {
          type: 'Feature',
          properties: {
            osm_type: 'N',
            osm_id: 9001,
            osm_key: 'amenity',
            osm_value: 'veterinary',
            name: 'Pets Clinic (Dr Darji)',
            street: 'RSC Road Number 48',
            locality: 'Gorai',
            city: 'Mumbai',
          },
          geometry: { coordinates: [72.8225, 19.2288] },
        },
        {
          type: 'Feature',
          properties: {
            osm_type: 'N',
            osm_id: 9002,
            osm_key: 'shop',
            osm_value: 'clothes',
            name: 'Peter England',
            city: 'Mumbai',
          },
          geometry: { coordinates: [72.8748, 19.2629] },
        },
      ],
    },
    'Borivali'
  );
  assert.equal(photonParsed.length, 1);
  assert.equal(photonParsed[0].id, 'osm-node-9001');
  assert.equal(photonParsed[0].categoryId, 'veterinary-clinics');

  const nominatimParsed = parseNominatimPlacesPayload(
    [
      {
        osm_type: 'node',
        osm_id: 9501,
        lat: '19.2768',
        lon: '72.7906',
        category: 'shop',
        type: 'pet',
        name: 'Salim Raj Pet Shop',
        address: { road: 'Uttan Road', suburb: 'Borivali', city: 'Mumbai' },
        extratags: { opening_hours: 'Mo-Su 10:00-21:00' },
      },
    ],
    'Borivali'
  );
  assert.equal(nominatimParsed.length, 1);
  assert.equal(nominatimParsed[0].categoryId, 'pet-shops');
  assert.equal(nominatimParsed[0].openingHours, 'Mo-Su 10:00-21:00');
});
