import type { Appointment, Medication, VaccinationStatus } from '@/types';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return getTodayIsoDate();
  const copy = new Date(parsed.getTime());
  copy.setDate(copy.getDate() + days);
  const year = copy.getFullYear();
  const month = String(copy.getMonth() + 1).padStart(2, '0');
  const day = String(copy.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value || !ISO_DATE_REGEX.test(value.trim())) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

export function isValidTime24(value: string): boolean {
  return TIME_24_REGEX.test(value.trim());
}

export function calculateAgeFromDob(dateOfBirth: string): string {
  const dob = parseIsoDate(dateOfBirth);
  if (!dob) return 'Unknown age';

  const today = new Date();
  const todayLocal = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  if (dob.getTime() > todayLocal.getTime()) {
    return '0 months';
  }

  let years = todayLocal.getFullYear() - dob.getFullYear();
  let months = todayLocal.getMonth() - dob.getMonth();
  if (todayLocal.getDate() < dob.getDate()) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years >= 1) {
    return years === 1 ? '1 year' : `${years} years`;
  }
  if (months >= 1) {
    return months === 1 ? '1 month' : `${months} months`;
  }
  const diffDays = Math.max(
    0,
    Math.floor((todayLocal.getTime() - dob.getTime()) / (1000 * 60 * 60 * 24))
  );
  if (diffDays >= 7) {
    const weeks = Math.floor(diffDays / 7);
    return weeks === 1 ? '1 week' : `${weeks} weeks`;
  }
  return diffDays === 1 ? '1 day' : `${diffDays} days`;
}

export function calculateVaccinationStatus(
  nextDueDate: string | null | undefined
): VaccinationStatus {
  if (!nextDueDate || !nextDueDate.trim()) {
    return 'No due date';
  }
  const due = parseIsoDate(nextDueDate);
  if (!due) return 'No due date';

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0) return 'Overdue';
  if (diffDays <= 30) return 'Due soon';
  return 'Up to date';
}

export function isMedicationActive(medication: Medication): boolean {
  if (!medication.endDate) return true;
  return medication.endDate >= getTodayIsoDate();
}

export function isAppointmentUpcoming(appointment: Appointment): boolean {
  if (appointment.status !== 'Scheduled') return false;
  return appointment.appointmentDate >= getTodayIsoDate();
}

export function combineDateAndTime(
  isoDate: string | null | undefined,
  time24: string | null | undefined = '09:00'
): Date | null {
  const date = parseIsoDate(isoDate);
  if (!date) return null;

  const cleanTime = time24 && isValidTime24(time24) ? time24.trim() : '09:00';
  const [hours, minutes] = cleanTime.split(':').map(Number);

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
    0,
    0
  );
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate || 'Not set';
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = MONTH_NAMES[parsed.getMonth()];
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDisplayTime(time24: string | null | undefined): string {
  if (!time24 || !isValidTime24(time24)) return time24 || 'Not set';
  const [h, m] = time24.trim().split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}
