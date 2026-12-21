export type MedicationFrequency =
  | 'Once daily'
  | 'Twice daily'
  | 'Every 8 hours'
  | 'Weekly'
  | 'Monthly'
  | 'As needed';

export interface Medication {
  id: string;
  petId: string;
  medicationName: string;
  dosage: string;
  frequency: MedicationFrequency;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  instructions: string | null;
  reminderEnabled: boolean;
  reminderTime: string | null; // HH:mm
  notificationId: string | null;
  createdAt: string;
}

export interface CreateMedicationInput {
  petId: string;
  medicationName: string;
  dosage: string;
  frequency: MedicationFrequency;
  startDate: string;
  endDate?: string | null;
  instructions?: string | null;
  reminderEnabled: boolean;
  reminderTime?: string | null;
  notificationId?: string | null;
}

export interface UpdateMedicationInput {
  medicationName: string;
  dosage: string;
  frequency: MedicationFrequency;
  startDate: string;
  endDate?: string | null;
  instructions?: string | null;
  reminderEnabled: boolean;
  reminderTime?: string | null;
  notificationId?: string | null;
}
