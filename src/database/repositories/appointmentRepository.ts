import { generateRecordId, getDatabase } from '@/database/database';
import {
  Appointment,
  AppointmentStatus,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from '@/types';

interface AppointmentRow {
  id: string;
  petId: string;
  appointmentTitle: string;
  clinicName: string | null;
  veterinarianName: string | null;
  appointmentDate: string;
  appointmentTime: string;
  notes: string | null;
  status: string;
  reminderEnabled: number;
  notificationId: string | null;
  createdAt: string;
}

function mapAppointmentRow(row: AppointmentRow): Appointment {
  return {
    id: row.id,
    petId: row.petId,
    appointmentTitle: row.appointmentTitle,
    clinicName: row.clinicName ?? null,
    veterinarianName: row.veterinarianName ?? null,
    appointmentDate: row.appointmentDate,
    appointmentTime: row.appointmentTime,
    notes: row.notes ?? null,
    status: row.status as AppointmentStatus,
    reminderEnabled: row.reminderEnabled === 1,
    notificationId: row.notificationId ?? null,
    createdAt: row.createdAt,
  };
}

export async function getAllAppointments(): Promise<Appointment[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AppointmentRow>(
    'SELECT * FROM appointments ORDER BY appointmentDate ASC, appointmentTime ASC;'
  );
  return rows.map(mapAppointmentRow);
}

export async function getAppointmentsByPet(
  petId: string
): Promise<Appointment[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AppointmentRow>(
    'SELECT * FROM appointments WHERE petId = ? ORDER BY appointmentDate ASC, appointmentTime ASC;',
    [petId]
  );
  return rows.map(mapAppointmentRow);
}

export async function getAppointmentById(
  id: string
): Promise<Appointment | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AppointmentRow>(
    'SELECT * FROM appointments WHERE id = ?;',
    [id]
  );
  return row ? mapAppointmentRow(row) : null;
}

export async function createAppointment(
  input: CreateAppointmentInput
): Promise<Appointment> {
  const db = await getDatabase();
  const id = generateRecordId('appt');
  const nowIso = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO appointments (
      id, petId, appointmentTitle, clinicName, veterinarianName,
      appointmentDate, appointmentTime, notes, status, reminderEnabled, notificationId, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      input.petId,
      input.appointmentTitle.trim(),
      input.clinicName?.trim() || null,
      input.veterinarianName?.trim() || null,
      input.appointmentDate.trim(),
      input.appointmentTime.trim(),
      input.notes?.trim() || null,
      input.status ?? 'Scheduled',
      input.reminderEnabled ? 1 : 0,
      input.notificationId ?? null,
      nowIso,
    ]
  );

  const created = await getAppointmentById(id);
  if (!created) {
    throw new Error('Failed to load newly created appointment.');
  }
  return created;
}

export async function updateAppointment(
  id: string,
  input: UpdateAppointmentInput
): Promise<Appointment> {
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE appointments SET
      appointmentTitle = ?,
      clinicName = ?,
      veterinarianName = ?,
      appointmentDate = ?,
      appointmentTime = ?,
      notes = ?,
      status = ?,
      reminderEnabled = ?,
      notificationId = ?
    WHERE id = ?;`,
    [
      input.appointmentTitle.trim(),
      input.clinicName?.trim() || null,
      input.veterinarianName?.trim() || null,
      input.appointmentDate.trim(),
      input.appointmentTime.trim(),
      input.notes?.trim() || null,
      input.status,
      input.reminderEnabled ? 1 : 0,
      input.notificationId ?? null,
      id,
    ]
  );

  const updated = await getAppointmentById(id);
  if (!updated) {
    throw new Error('Appointment not found after update.');
  }
  return updated;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  notificationId: string | null = null
): Promise<Appointment> {
  const db = await getDatabase();
  const reminderFlag = status === 'Scheduled' ? 1 : 0;

  await db.runAsync(
    `UPDATE appointments SET
      status = ?,
      reminderEnabled = CASE WHEN ? = 'Scheduled' THEN reminderEnabled ELSE ? END,
      notificationId = ?
    WHERE id = ?;`,
    [status, status, reminderFlag, notificationId, id]
  );

  const updated = await getAppointmentById(id);
  if (!updated) {
    throw new Error('Appointment not found after status update.');
  }
  return updated;
}

export async function deleteAppointment(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM appointments WHERE id = ?;', [id]);
}
