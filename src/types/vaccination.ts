export type VaccinationStatus =
  | 'Up to date'
  | 'Due soon'
  | 'Overdue'
  | 'No due date';

export interface Vaccination {
  id: string;
  petId: string;
  vaccineName: string;
  administeredDate: string; // YYYY-MM-DD
  nextDueDate: string | null; // YYYY-MM-DD
  veterinarianName: string | null;
  notes: string | null;
  status: VaccinationStatus;
  reminderEnabled: boolean;
  notificationId: string | null;
  createdAt: string;
}

export interface CreateVaccinationInput {
  petId: string;
  vaccineName: string;
  administeredDate: string;
  nextDueDate?: string | null;
  veterinarianName?: string | null;
  notes?: string | null;
  reminderEnabled: boolean;
  notificationId?: string | null;
}

export interface UpdateVaccinationInput {
  vaccineName: string;
  administeredDate: string;
  nextDueDate?: string | null;
  veterinarianName?: string | null;
  notes?: string | null;
  reminderEnabled: boolean;
  notificationId?: string | null;
}
