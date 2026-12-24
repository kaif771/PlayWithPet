import type {
  AdoptionAgeGroup,
  AdoptionApplication,
  AdoptionApplicationStatus,
  AdoptionContactPreference,
  AdoptionGender,
  AdoptionListing,
  AdoptionListingStatus,
  AdoptionNotificationItem,
  AdoptionNotificationType,
  AdoptionSize,
  AdoptionSpecies,
  LostFoundContactPreference,
  LostFoundReport,
  LostFoundReportType,
  LostFoundStatus,
  SafetyReportReason,
  VerificationRequest,
  VerificationStatus,
} from '../types/adoption';
import type { ModerationStatus } from '../types/community';
import type { Coordinates } from '../types/service';

export const ADOPTION_SPECIES_OPTIONS: AdoptionSpecies[] = [
  'Dog',
  'Cat',
  'Bird',
  'Rabbit',
  'Other',
];

export const ADOPTION_AGE_GROUPS: AdoptionAgeGroup[] = [
  'Puppy/Kitten',
  'Young',
  'Adult',
  'Senior',
  'Unknown',
];

export const ADOPTION_GENDERS: AdoptionGender[] = ['Male', 'Female', 'Unknown'];

export const ADOPTION_SIZES: AdoptionSize[] = [
  'Small',
  'Medium',
  'Large',
  'Unknown',
];

export const SAFETY_REPORT_REASONS: Array<{
  id: SafetyReportReason;
  label: string;
  description: string;
}> = [
  {
    id: 'scam_or_fraud',
    label: 'Scam or Fake Listing',
    description: 'Advance fee demands, suspicious payment requests, or impersonation',
  },
  {
    id: 'animal_welfare',
    label: 'Animal Welfare Concern',
    description: 'Unsafe conditions, illegal breeding/trade, or mistreatment',
  },
  {
    id: 'inaccurate_info',
    label: 'Inaccurate Details',
    description: 'Wrong pet status, location, or misleading description',
  },
  {
    id: 'suspicious_pricing',
    label: 'Suspicious Selling / Commercial Fee',
    description: 'Disguised commercial pet sales violating adoption policies',
  },
  {
    id: 'harassment',
    label: 'Harassment',
    description: 'Abusive messages or unsafe contact behavior',
  },
  {
    id: 'spam',
    label: 'Spam',
    description: 'Duplicate, automated, or off-topic posts',
  },
  {
    id: 'other',
    label: 'Other',
    description: 'Other safety or policy issue',
  },
];

const VALID_SPECIES = new Set<string>(ADOPTION_SPECIES_OPTIONS);
const VALID_AGE_GROUPS = new Set<string>(ADOPTION_AGE_GROUPS);
const VALID_GENDERS = new Set<string>(ADOPTION_GENDERS);
const VALID_SIZES = new Set<string>(ADOPTION_SIZES);
const VALID_LISTING_STATUSES = new Set<AdoptionListingStatus>([
  'AVAILABLE',
  'PAUSED',
  'ADOPTED',
  'CLOSED',
]);
const VALID_APP_STATUSES = new Set<AdoptionApplicationStatus>([
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
]);
const VALID_LOST_FOUND_STATUSES = new Set<LostFoundStatus>([
  'ACTIVE',
  'REUNITED',
  'CLOSED',
  'EXPIRED',
]);
const VALID_VERIFICATION_STATUSES = new Set<VerificationStatus>([
  'UNVERIFIED',
  'PENDING_VERIFICATION',
  'VERIFIED',
  'REJECTED',
]);
const VALID_MODERATION_STATUSES = new Set<ModerationStatus>([
  'active',
  'flagged',
  'removed',
]);

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function asIsoString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      const dt = (value as { toDate: () => Date }).toDate();
      if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
        return dt.toISOString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function sanitizeAdoptionText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Coarsens coordinates to ~1.1 km precision (2 decimal places) so approximate
 * discovery works without exposing an owner's residential address.
 */
export function coarsenCoordinate(coord: number | null | undefined): number | null {
  if (typeof coord !== 'number' || !Number.isFinite(coord)) return null;
  return Math.round(coord * 100) / 100;
}

export function isValidHttpsImageUrl(url: string | null | undefined): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  return /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed);
}

export function computeHaversineKm(
  from: Coordinates | null | undefined,
  toLat: number | null | undefined,
  toLon: number | null | undefined
): number | null {
  if (
    !from ||
    typeof toLat !== 'number' ||
    typeof toLon !== 'number' ||
    !Number.isFinite(from.latitude) ||
    !Number.isFinite(from.longitude) ||
    !Number.isFinite(toLat) ||
    !Number.isFinite(toLon)
  ) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(toLat - from.latitude);
  const dLon = toRad(toLon - from.longitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.latitude)) *
      Math.cos(toRad(toLat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function buildAdoptionApplicationId(
  listingId: string,
  applicantUid: string
): string {
  return `${listingId.trim()}_${applicantUid.trim()}`;
}

export function buildSafetyReportId(
  targetType: string,
  targetId: string,
  reporterUid: string
): string {
  return `${targetType.trim()}_${targetId.trim()}_${reporterUid.trim()}`;
}

export function validateAdoptionListingInput(input: {
  petName: string;
  species: string;
  ageLabel: string;
  description: string;
  adoptionRequirements: string;
  areaLabel: string;
  externalImageUrl?: string | null;
}): { valid: true } | { valid: false; message: string } {
  const petName = sanitizeAdoptionText(input.petName);
  const description = sanitizeAdoptionText(input.description);
  const requirements = sanitizeAdoptionText(input.adoptionRequirements);
  const area = sanitizeAdoptionText(input.areaLabel);
  const age = sanitizeAdoptionText(input.ageLabel);

  if (petName.length < 2 || petName.length > 50) {
    return { valid: false, message: 'Pet name must be between 2 and 50 characters.' };
  }
  if (!VALID_SPECIES.has(input.species)) {
    return { valid: false, message: 'Please select a valid pet category.' };
  }
  if (age.length < 1 || age.length > 40) {
    return { valid: false, message: 'Please specify an age or estimated age.' };
  }
  if (description.length < 10 || description.length > 2000) {
    return {
      valid: false,
      message: 'Description must be between 10 and 2,000 characters.',
    };
  }
  if (requirements.length < 5 || requirements.length > 1000) {
    return {
      valid: false,
      message: 'Please provide adoption requirements (at least 5 characters).',
    };
  }
  if (area.length < 2 || area.length > 100) {
    return {
      valid: false,
      message: 'Please provide an approximate area or neighborhood (no full home address).',
    };
  }
  if (input.externalImageUrl && !isValidHttpsImageUrl(input.externalImageUrl)) {
    return {
      valid: false,
      message: 'Optional image URL must be a valid https:// URL.',
    };
  }
  return { valid: true };
}

export function validateAdoptionApplicationInput(input: {
  experienceText: string;
  carePlanText: string;
  householdSummary: string;
}): { valid: true } | { valid: false; message: string } {
  if (sanitizeAdoptionText(input.experienceText).length < 10) {
    return {
      valid: false,
      message: 'Please describe your pet care experience (at least 10 characters).',
    };
  }
  if (sanitizeAdoptionText(input.carePlanText).length < 10) {
    return {
      valid: false,
      message: 'Please share your care and home plan (at least 10 characters).',
    };
  }
  if (sanitizeAdoptionText(input.householdSummary).length < 3) {
    return {
      valid: false,
      message: 'Please add a brief household summary.',
    };
  }
  return { valid: true };
}

export function validateLostFoundReportInput(input: {
  reportType: string;
  species: string;
  identifyingCharacteristics: string;
  eventDate: string;
  areaLabel: string;
  description: string;
  contactPreference: LostFoundContactPreference;
  consentedPhone?: string | null;
}): { valid: true } | { valid: false; message: string } {
  if (input.reportType !== 'LOST PET' && input.reportType !== 'FOUND PET') {
    return { valid: false, message: 'Report type must be LOST PET or FOUND PET.' };
  }
  if (!VALID_SPECIES.has(input.species)) {
    return { valid: false, message: 'Please select a valid pet category.' };
  }
  if (sanitizeAdoptionText(input.identifyingCharacteristics).length < 5) {
    return {
      valid: false,
      message: 'Describe identifying characteristics (at least 5 characters).',
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate.trim())) {
    return { valid: false, message: 'Use YYYY-MM-DD format for last seen / found date.' };
  }
  if (sanitizeAdoptionText(input.areaLabel).length < 2) {
    return {
      valid: false,
      message: 'Provide an approximate area or landmark (no exact home address).',
    };
  }
  if (sanitizeAdoptionText(input.description).length < 10) {
    return {
      valid: false,
      message: 'Please provide additional details (at least 10 characters).',
    };
  }
  if (input.contactPreference === 'consent_phone') {
    const phoneDigits = (input.consentedPhone ?? '').replace(/[^\d+]/g, '');
    if (phoneDigits.length < 7) {
      return {
        valid: false,
        message: 'Enter a valid phone number or switch to in-app contact.',
      };
    }
  }
  return { valid: true };
}

export function canApplicantWithdrawApplication(
  status: AdoptionApplicationStatus
): boolean {
  return status === 'SUBMITTED' || status === 'UNDER_REVIEW';
}

export function canTransitionAdoptionApplicationStatus(
  fromStatus: AdoptionApplicationStatus,
  toStatus: AdoptionApplicationStatus,
  actor: 'applicant' | 'owner'
): boolean {
  if (fromStatus === toStatus) return false;
  if (actor === 'applicant') {
    return canApplicantWithdrawApplication(fromStatus) && toStatus === 'WITHDRAWN';
  }
  if (fromStatus === 'SUBMITTED') {
    return (
      toStatus === 'UNDER_REVIEW' ||
      toStatus === 'APPROVED' ||
      toStatus === 'REJECTED'
    );
  }
  if (fromStatus === 'UNDER_REVIEW') {
    return toStatus === 'APPROVED' || toStatus === 'REJECTED';
  }
  return false;
}

export function canTransitionAdoptionListingStatus(
  fromStatus: AdoptionListingStatus,
  toStatus: AdoptionListingStatus
): boolean {
  if (fromStatus === toStatus) return false;
  if (fromStatus === 'CLOSED') return false;
  return VALID_LISTING_STATUSES.has(toStatus);
}

export function canTransitionLostFoundStatus(
  fromStatus: LostFoundStatus,
  toStatus: LostFoundStatus
): boolean {
  if (fromStatus === toStatus) return false;
  if (fromStatus === 'REUNITED' || fromStatus === 'CLOSED') return false;
  return toStatus === 'REUNITED' || toStatus === 'CLOSED' || toStatus === 'ACTIVE';
}

export function parseAdoptionListingDoc(
  docId: string,
  data: Record<string, unknown>
): AdoptionListing | null {
  const id = asTrimmedString(docId);
  const ownerUid = asTrimmedString(data.ownerUid);
  const ownerName = asTrimmedString(data.ownerName);
  const petName = asTrimmedString(data.petName);
  const rawSpecies = asTrimmedString(data.species);
  const description = asTrimmedString(data.description);
  const areaLabel = asTrimmedString(data.areaLabel);
  const rawStatus = asTrimmedString(data.status) as AdoptionListingStatus | null;
  const rawVerification = asTrimmedString(data.verificationStatus) as VerificationStatus | null;
  const rawModeration = asTrimmedString(data.moderationStatus) as ModerationStatus | null;

  if (
    !id ||
    !ownerUid ||
    !ownerName ||
    !petName ||
    !rawSpecies ||
    !VALID_SPECIES.has(rawSpecies) ||
    !description ||
    !areaLabel ||
    !rawStatus ||
    !VALID_LISTING_STATUSES.has(rawStatus)
  ) {
    return null;
  }

  const moderationStatus: ModerationStatus =
    rawModeration && VALID_MODERATION_STATUSES.has(rawModeration)
      ? rawModeration
      : 'active';
  if (moderationStatus === 'removed') return null;

  const verificationStatus: VerificationStatus =
    rawVerification && VALID_VERIFICATION_STATUSES.has(rawVerification)
      ? rawVerification
      : 'UNVERIFIED';

  const rawAgeGroup = asTrimmedString(data.ageGroup);
  const rawGender = asTrimmedString(data.gender);
  const rawSize = asTrimmedString(data.size);
  const rawContactPref = asTrimmedString(data.contactPreference);
  const externalUrl = asTrimmedString(data.externalImageUrl);

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();

  return {
    id,
    ownerUid,
    ownerName,
    isOrganization: data.isOrganization === true,
    organizationName: asTrimmedString(data.organizationName),
    petName,
    species: rawSpecies as AdoptionSpecies,
    breed: asTrimmedString(data.breed) ?? 'Mixed / Unknown',
    ageLabel: asTrimmedString(data.ageLabel) ?? 'Age not listed',
    ageGroup:
      rawAgeGroup && VALID_AGE_GROUPS.has(rawAgeGroup)
        ? (rawAgeGroup as AdoptionAgeGroup)
        : 'Unknown',
    gender:
      rawGender && VALID_GENDERS.has(rawGender)
        ? (rawGender as AdoptionGender)
        : 'Unknown',
    size:
      rawSize && VALID_SIZES.has(rawSize)
        ? (rawSize as AdoptionSize)
        : 'Unknown',
    description,
    sharedHealthSummary: asTrimmedString(data.sharedHealthSummary),
    vaccinationSummary: asTrimmedString(data.vaccinationSummary),
    temperament: asTrimmedString(data.temperament),
    specialCareRequirements: asTrimmedString(data.specialCareRequirements),
    adoptionRequirements:
      asTrimmedString(data.adoptionRequirements) ?? 'Standard home check and care commitment.',
    areaLabel,
    city: asTrimmedString(data.city),
    latitude: typeof data.latitude === 'number' ? data.latitude : null,
    longitude: typeof data.longitude === 'number' ? data.longitude : null,
    distanceKm: null,
    externalImageUrl:
      externalUrl && isValidHttpsImageUrl(externalUrl) ? externalUrl : null,
    contactPreference:
      rawContactPref === 'phone_on_approval' ? 'phone_on_approval' : 'in_app',
    status: rawStatus,
    verificationStatus,
    moderationStatus,
    applicationCount: asNonNegativeInt(data.applicationCount),
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseAdoptionApplicationDoc(
  docId: string,
  data: Record<string, unknown>
): AdoptionApplication | null {
  const id = asTrimmedString(docId);
  const listingId = asTrimmedString(data.listingId);
  const listingOwnerUid = asTrimmedString(data.listingOwnerUid);
  const applicantUid = asTrimmedString(data.applicantUid);
  const rawStatus = asTrimmedString(data.status) as AdoptionApplicationStatus | null;

  if (
    !id ||
    !listingId ||
    !listingOwnerUid ||
    !applicantUid ||
    !rawStatus ||
    !VALID_APP_STATUSES.has(rawStatus)
  ) {
    return null;
  }

  const rawSpecies = asTrimmedString(data.listingSpecies);
  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();

  return {
    id,
    listingId,
    listingPetName: asTrimmedString(data.listingPetName) ?? 'Pet',
    listingSpecies:
      rawSpecies && VALID_SPECIES.has(rawSpecies)
        ? (rawSpecies as AdoptionSpecies)
        : 'Other',
    listingOwnerUid,
    listingOwnerName: asTrimmedString(data.listingOwnerName) ?? 'Owner',
    applicantUid,
    applicantName: asTrimmedString(data.applicantName) ?? 'Applicant',
    experienceText: asTrimmedString(data.experienceText) ?? '',
    carePlanText: asTrimmedString(data.carePlanText) ?? '',
    householdSummary: asTrimmedString(data.householdSummary) ?? '',
    optionalContactNote: asTrimmedString(data.optionalContactNote),
    status: rawStatus,
    ownerNote: asTrimmedString(data.ownerNote),
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseLostFoundReportDoc(
  docId: string,
  data: Record<string, unknown>
): LostFoundReport | null {
  const id = asTrimmedString(docId);
  const reportType = asTrimmedString(data.reportType) as LostFoundReportType | null;
  const ownerUid = asTrimmedString(data.ownerUid);
  const rawSpecies = asTrimmedString(data.species);
  const identifyingCharacteristics = asTrimmedString(
    data.identifyingCharacteristics
  );
  const eventDate = asTrimmedString(data.eventDate);
  const areaLabel = asTrimmedString(data.areaLabel);
  const description = asTrimmedString(data.description);
  const rawStatus = asTrimmedString(data.status) as LostFoundStatus | null;
  const rawModeration = asTrimmedString(data.moderationStatus) as ModerationStatus | null;

  if (
    !id ||
    (reportType !== 'LOST PET' && reportType !== 'FOUND PET') ||
    !ownerUid ||
    !rawSpecies ||
    !VALID_SPECIES.has(rawSpecies) ||
    !identifyingCharacteristics ||
    !eventDate ||
    !areaLabel ||
    !description ||
    !rawStatus ||
    !VALID_LOST_FOUND_STATUSES.has(rawStatus)
  ) {
    return null;
  }

  const moderationStatus: ModerationStatus =
    rawModeration && VALID_MODERATION_STATUSES.has(rawModeration)
      ? rawModeration
      : 'active';
  if (moderationStatus === 'removed') return null;

  const rawGender = asTrimmedString(data.gender);
  const rawVerification = asTrimmedString(data.verificationStatus) as VerificationStatus | null;
  const contactPref: LostFoundContactPreference =
    data.contactPreference === 'consent_phone' ? 'consent_phone' : 'in_app';
  const consentedPhone =
    contactPref === 'consent_phone' ? asTrimmedString(data.consentedPhone) : null;

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();

  return {
    id,
    reportType,
    ownerUid,
    ownerName: asTrimmedString(data.ownerName) ?? 'Pet Parent',
    petName: asTrimmedString(data.petName),
    species: rawSpecies as AdoptionSpecies,
    breed: asTrimmedString(data.breed),
    approximateAge: asTrimmedString(data.approximateAge),
    gender:
      rawGender && VALID_GENDERS.has(rawGender)
        ? (rawGender as AdoptionGender)
        : 'Unknown',
    identifyingCharacteristics,
    collarOrTagDetails: asTrimmedString(data.collarOrTagDetails),
    eventDate,
    areaLabel,
    city: asTrimmedString(data.city),
    latitude: typeof data.latitude === 'number' ? data.latitude : null,
    longitude: typeof data.longitude === 'number' ? data.longitude : null,
    distanceKm: null,
    description,
    contactPreference: contactPref,
    consentedPhone,
    status: rawStatus,
    verificationStatus:
      rawVerification && VALID_VERIFICATION_STATUSES.has(rawVerification)
        ? rawVerification
        : 'UNVERIFIED',
    moderationStatus,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseVerificationRequestDoc(
  docId: string,
  data: Record<string, unknown>
): VerificationRequest | null {
  const id = asTrimmedString(docId);
  const requesterUid = asTrimmedString(data.requesterUid);
  const targetId = asTrimmedString(data.targetId);
  const targetType =
    data.targetType === 'organization' ? 'organization' : 'adoption_listing';
  const rawStatus = asTrimmedString(data.status) as VerificationStatus | null;

  if (!id || !requesterUid || !targetId) return null;
  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();

  return {
    id,
    requesterUid,
    requesterName: asTrimmedString(data.requesterName) ?? 'User',
    targetType,
    targetId,
    organizationName: asTrimmedString(data.organizationName),
    credentialsSummary: asTrimmedString(data.credentialsSummary) ?? '',
    status:
      rawStatus && VALID_VERIFICATION_STATUSES.has(rawStatus)
        ? rawStatus
        : 'PENDING_VERIFICATION',
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseAdoptionNotificationDoc(
  docId: string,
  data: Record<string, unknown>
): AdoptionNotificationItem | null {
  const id = asTrimmedString(docId);
  const recipientUid = asTrimmedString(data.recipientUid);
  const actorUid = asTrimmedString(data.actorUid);
  const type = asTrimmedString(data.type) as AdoptionNotificationType | null;
  const title = asTrimmedString(data.title);
  const body = asTrimmedString(data.body);

  if (!id || !recipientUid || !actorUid || !type || !title || !body) return null;
  return {
    id,
    recipientUid,
    actorUid,
    actorName: asTrimmedString(data.actorName) ?? 'Member',
    type,
    targetId: asTrimmedString(data.targetId) ?? '',
    title,
    body,
    read: data.read === true,
    createdAt: asIsoString(data.createdAt) ?? new Date(0).toISOString(),
  };
}

export function attachDistancesToAdoptionListings(
  listings: AdoptionListing[],
  userCoords: Coordinates | null
): AdoptionListing[] {
  return listings.map((item) => ({
    ...item,
    distanceKm: computeHaversineKm(userCoords, item.latitude, item.longitude),
  }));
}

export function attachDistancesToLostFoundReports(
  reports: LostFoundReport[],
  userCoords: Coordinates | null
): LostFoundReport[] {
  return reports.map((item) => ({
    ...item,
    distanceKm: computeHaversineKm(userCoords, item.latitude, item.longitude),
  }));
}

export function filterAdoptionListings(
  listings: AdoptionListing[],
  filters: {
    query: string;
    species: AdoptionSpecies | 'All';
    ageGroup: AdoptionAgeGroup | 'All';
    gender: AdoptionGender | 'All';
    size: AdoptionSize | 'All';
    areaQuery: string | null;
    blockedUids: Set<string>;
    includeUnavailable?: boolean;
  }
): AdoptionListing[] {
  const q = filters.query.trim().toLowerCase();
  const area = filters.areaQuery?.trim().toLowerCase() ?? '';

  return listings
    .filter((item) => {
      if (item.moderationStatus === 'removed') return false;
      if (filters.blockedUids.has(item.ownerUid)) return false;
      if (!filters.includeUnavailable && item.status !== 'AVAILABLE') {
        return false;
      }
      if (filters.species !== 'All' && item.species !== filters.species) {
        return false;
      }
      if (filters.ageGroup !== 'All' && item.ageGroup !== filters.ageGroup) {
        return false;
      }
      if (filters.gender !== 'All' && item.gender !== filters.gender) {
        return false;
      }
      if (filters.size !== 'All' && item.size !== filters.size) {
        return false;
      }
      if (area) {
        const hay = `${item.areaLabel} ${item.city ?? ''}`.toLowerCase();
        if (!hay.includes(area)) return false;
      }
      if (q) {
        const text = `${item.petName} ${item.breed} ${item.species} ${item.areaLabel} ${item.organizationName ?? ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function filterLostFoundReports(
  reports: LostFoundReport[],
  filters: {
    reportType: LostFoundReportType | 'ALL';
    species: AdoptionSpecies | 'All';
    query: string;
    areaQuery: string | null;
    dateAfter: string | null;
    blockedUids: Set<string>;
    onlyActive?: boolean;
  }
): LostFoundReport[] {
  const q = filters.query.trim().toLowerCase();
  const area = filters.areaQuery?.trim().toLowerCase() ?? '';

  return reports
    .filter((item) => {
      if (item.moderationStatus === 'removed') return false;
      if (filters.blockedUids.has(item.ownerUid)) return false;
      if (filters.onlyActive && item.status !== 'ACTIVE') return false;
      if (
        filters.reportType !== 'ALL' &&
        item.reportType !== filters.reportType
      ) {
        return false;
      }
      if (filters.species !== 'All' && item.species !== filters.species) {
        return false;
      }
      if (filters.dateAfter && item.eventDate < filters.dateAfter) {
        return false;
      }
      if (area) {
        const hay = `${item.areaLabel} ${item.city ?? ''}`.toLowerCase();
        if (!hay.includes(area)) return false;
      }
      if (q) {
        const text = `${item.petName ?? ''} ${item.breed ?? ''} ${item.species} ${item.identifyingCharacteristics} ${item.areaLabel}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
