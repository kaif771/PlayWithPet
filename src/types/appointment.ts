export type AppointmentStatus = 'Scheduled' | 'Completed' | 'Cancelled';

export interface Appointment {
  id: string;
  petId: string;
  appointmentTitle: string;
  clinicName: string | null;
  veterinarianName: string | null;
  appointmentDate: string; // YYYY-MM-DD
  appointmentTime: string; // HH:mm
  notes: string | null;
  status: AppointmentStatus;
  reminderEnabled: boolean;
  notificationId: string | null;
  createdAt: string;
}

export interface CreateAppointmentInput {
  petId: string;
  appointmentTitle: string;
  clinicName?: string | null;
  veterinarianName?: string | null;
  appointmentDate: string;
  appointmentTime: string;
  notes?: string | null;
  status?: AppointmentStatus;
  reminderEnabled: boolean;
  notificationId?: string | null;
}

export interface UpdateAppointmentInput {
  appointmentTitle: string;
  clinicName?: string | null;
  veterinarianName?: string | null;
  appointmentDate: string;
  appointmentTime: string;
  notes?: string | null;
  status: AppointmentStatus;
  reminderEnabled: boolean;
  notificationId?: string | null;
}
