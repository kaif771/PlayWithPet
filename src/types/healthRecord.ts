export type HealthRecordType =
  | 'General Checkup'
  | 'Vaccination'
  | 'Surgery'
  | 'Allergy'
  | 'Injury'
  | 'Dental'
  | 'Other';

export interface HealthRecord {
  id: string;
  petId: string;
  title: string;
  recordType: HealthRecordType;
  description: string | null;
  date: string; // YYYY-MM-DD
  veterinarianName: string | null;
  clinicName: string | null;
  attachmentUri: string | null;
  createdAt: string;
}

export interface CreateHealthRecordInput {
  petId: string;
  title: string;
  recordType: HealthRecordType;
  description?: string | null;
  date: string;
  veterinarianName?: string | null;
  clinicName?: string | null;
  attachmentUri?: string | null;
}

export interface UpdateHealthRecordInput {
  title: string;
  recordType: HealthRecordType;
  description?: string | null;
  date: string;
  veterinarianName?: string | null;
  clinicName?: string | null;
  attachmentUri?: string | null;
}
