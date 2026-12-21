import { isValidIsoDate, isValidTime24 } from './dateUtils';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (e.g. alex@example.com).';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Please enter a password.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Please enter your full name.';
  }
  if (trimmed.length < 2) {
    return 'Name must be at least 2 characters long.';
  }
  return null;
}

export function validateRequiredText(value: string, label: string): string | null {
  if (!value.trim()) {
    return `${label} is required.`;
  }
  return null;
}

export function validatePositiveNumber(
  value: string,
  label: string
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return `${label} is required.`;
  }
  const parsed = Number(trimmed);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return `Enter a valid ${label.toLowerCase()} greater than 0.`;
  }
  return null;
}

export function validateIsoDateField(
  value: string,
  label: string,
  required = true
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? `${label} is required.` : null;
  }
  if (!isValidIsoDate(trimmed)) {
    return `Use YYYY-MM-DD format for ${label.toLowerCase()} (e.g. 2026-06-15).`;
  }
  return null;
}

export function validateTime24Field(
  value: string,
  label: string,
  required = true
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? `${label} is required.` : null;
  }
  if (!isValidTime24(trimmed)) {
    return `Use 24-hour HH:MM format for ${label.toLowerCase()} (e.g. 14:30).`;
  }
  return null;
}
