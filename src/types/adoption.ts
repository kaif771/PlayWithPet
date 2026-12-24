import type { Timestamp } from 'firebase/firestore';
import type { ModerationStatus } from './community';

export type AdoptionSpecies = 'Dog' | 'Cat' | 'Bird' | 'Rabbit' | 'Other';

export type AdoptionAgeGroup =
  | 'Puppy/Kitten'
  | 'Young'
  | 'Adult'
  | 'Senior'
  | 'Unknown';

export type AdoptionGender = 'Male' | 'Female' | 'Unknown';

export type AdoptionSize = 'Small' | 'Medium' | 'Large' | 'Unknown';

export type AdoptionListingStatus =
  | 'AVAILABLE'
  | 'PAUSED'
  | 'ADOPTED'
  | 'CLOSED';

export type VerificationStatus =
  | 'UNVERIFIED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED';

export type AdoptionApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN';

export type AdoptionContactPreference = 'in_app' | 'phone_on_approval';

export interface AdoptionListing {
  id: string;
  ownerUid: string;
  ownerName: string;
  isOrganization: boolean;
  organizationName: string | null;
  petName: string;
  species: AdoptionSpecies;
  breed: string;
  ageLabel: string;
  ageGroup: AdoptionAgeGroup;
  gender: AdoptionGender;
  size: AdoptionSize;
  description: string;
  sharedHealthSummary: string | null;
  vaccinationSummary: string | null;
  temperament: string | null;
  specialCareRequirements: string | null;
  adoptionRequirements: string;
  areaLabel: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  externalImageUrl: string | null;
  contactPreference: AdoptionContactPreference;
  status: AdoptionListingStatus;
  verificationStatus: VerificationStatus;
  moderationStatus: ModerationStatus;
  applicationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdoptionApplication {
  id: string;
  listingId: string;
  listingPetName: string;
  listingSpecies: AdoptionSpecies;
  listingOwnerUid: string;
  listingOwnerName: string;
  applicantUid: string;
  applicantName: string;
  experienceText: string;
  carePlanText: string;
  householdSummary: string;
  optionalContactNote: string | null;
  status: AdoptionApplicationStatus;
  ownerNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LostFoundReportType = 'LOST PET' | 'FOUND PET';

export type LostFoundStatus = 'ACTIVE' | 'REUNITED' | 'CLOSED' | 'EXPIRED';

export type LostFoundContactPreference = 'in_app' | 'consent_phone';

export interface LostFoundReport {
  id: string;
  reportType: LostFoundReportType;
  ownerUid: string;
  ownerName: string;
  petName: string | null;
  species: AdoptionSpecies;
  breed: string | null;
  approximateAge: string | null;
  gender: AdoptionGender;
  identifyingCharacteristics: string;
  collarOrTagDetails: string | null;
  eventDate: string;
  areaLabel: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  description: string;
  contactPreference: LostFoundContactPreference;
  consentedPhone: string | null;
  status: LostFoundStatus;
  verificationStatus: VerificationStatus;
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export type SafetyReportTargetType =
  | 'adoption_listing'
  | 'lost_found_report'
  | 'user';

export type SafetyReportReason =
  | 'scam_or_fraud'
  | 'suspicious_pricing'
  | 'animal_welfare'
  | 'inaccurate_info'
  | 'harassment'
  | 'spam'
  | 'other';

export interface ListingSafetyReport {
  id: string;
  targetType: SafetyReportTargetType;
  targetId: string;
  targetOwnerUid: string | null;
  reason: SafetyReportReason;
  details: string | null;
  reporterUid: string;
  status: 'pending';
  createdAt: Timestamp | string;
}

export interface VerificationRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  targetType: 'organization' | 'adoption_listing';
  targetId: string;
  organizationName: string | null;
  credentialsSummary: string;
  status: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export type AdoptionNotificationType =
  | 'application_received'
  | 'application_status'
  | 'contact_update'
  | 'lost_found_activity'
  | 'reunited_update';

export interface AdoptionNotificationItem {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  type: AdoptionNotificationType;
  targetId: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
