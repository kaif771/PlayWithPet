import type { FieldValue, Timestamp } from 'firebase/firestore';

import type { Appointment, AppointmentStatus } from './appointment';
import type { HealthRecord, HealthRecordType } from './healthRecord';
import type { LocalMediaMetadata } from './media';
import type { Medication, MedicationFrequency } from './medication';
import type { Pet, PetGender, PetSpecies, WeightUnit } from './pet';
import type { Vaccination, VaccinationStatus } from './vaccination';

export type AccountStatus = 'active' | 'suspended' | 'pending_review';

export type FirestoreDateValue = Timestamp | FieldValue;

export interface FirestoreUserDocument {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  provider: string;
  accountStatus: AccountStatus;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

export interface FirestorePetDocument {
  id: string;
  ownerUid: string;
  name: string;
  species: PetSpecies;
  breed: string;
  dateOfBirth: string;
  gender: PetGender;
  weight: number;
  weightUnit: WeightUnit;
  color: string | null;
  photoMedia: LocalMediaMetadata | null;
  notes: string | null;
  isDemo: boolean;
  localCreatedAt: string;
  localUpdatedAt: string;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

export interface FirestoreHealthRecordDocument {
  id: string;
  ownerUid: string;
  petId: string;
  title: string;
  recordType: HealthRecordType;
  description: string | null;
  date: string;
  veterinarianName: string | null;
  clinicName: string | null;
  attachmentMedia: LocalMediaMetadata | null;
  localCreatedAt: string;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

export interface FirestoreVaccinationDocument {
  id: string;
  ownerUid: string;
  petId: string;
  vaccineName: string;
  administeredDate: string;
  nextDueDate: string | null;
  veterinarianName: string | null;
  notes: string | null;
  status: VaccinationStatus;
  reminderEnabled: boolean;
  localCreatedAt: string;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

export interface FirestoreMedicationDocument {
  id: string;
  ownerUid: string;
  petId: string;
  medicationName: string;
  dosage: string;
  frequency: MedicationFrequency;
  startDate: string;
  endDate: string | null;
  instructions: string | null;
  reminderEnabled: boolean;
  reminderTime: string | null;
  localCreatedAt: string;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

export interface FirestoreAppointmentDocument {
  id: string;
  ownerUid: string;
  petId: string;
  appointmentTitle: string;
  clinicName: string | null;
  veterinarianName: string | null;
  appointmentDate: string;
  appointmentTime: string;
  notes: string | null;
  status: AppointmentStatus;
  reminderEnabled: boolean;
  localCreatedAt: string;
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

/**
 * Text-based community post document (Firebase Spark free-tier compatible).
 */
export interface FirestoreCommunityPostDocument {
  id: string;
  authorUid: string;
  authorDisplayName: string;
  petName: string;
  petBreed: string;
  category: 'Moments' | 'Playdates' | 'Health Tips' | 'Adoption';
  content: string;
  likesCount: number;
  commentsCount: number;
  status: 'active' | 'hidden';
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

/**
 * Text-based adoption listing document (Firebase Spark free-tier compatible).
 */
export interface FirestoreAdoptionListingDocument {
  id: string;
  publisherUid: string;
  petName: string;
  species: PetSpecies;
  breed: string;
  ageLabel: string;
  summary: string;
  organizationName: string | null;
  status: 'open' | 'adopted' | 'closed';
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

/**
 * Text-based lost & found listing document (Firebase Spark free-tier compatible).
 */
export interface FirestoreLostFoundListingDocument {
  id: string;
  reporterUid: string;
  listingType: 'lost' | 'found';
  petName: string | null;
  species: PetSpecies;
  description: string;
  areaLabel: string;
  status: 'open' | 'resolved';
  createdAt: FirestoreDateValue;
  updatedAt: FirestoreDateValue;
}

/**
 * Repository contract prepared for Phase 2 cloud synchronization so UI screens
 * remain decoupled from SQLite vs Firestore implementations.
 */
export interface CloudPetDataRepository {
  listPets(uid: string): Promise<Pet[]>;
  listHealthRecords(uid: string, petId: string): Promise<HealthRecord[]>;
  listVaccinations(uid: string, petId: string): Promise<Vaccination[]>;
  listMedications(uid: string, petId: string): Promise<Medication[]>;
  listAppointments(uid: string, petId: string): Promise<Appointment[]>;
}
