export const Palette = {
  primary: '#E99000',
  primaryDark: '#D98200',
  primarySoft: '#FFF2DB',
  background: '#F8F3EA',
  creamSurface: '#FDFBF7',
  white: '#FFFFFF',
  charcoal: '#171717',
  blackNav: '#050505',
  accent: '#E99000',
  accentSoft: '#FFE0CA',
  mutedText: '#777777',
  secondaryText: '#4F4D49',
  success: '#2E8B57',
  successSoft: '#D8F1C8',
  warning: '#D98200',
  warningSoft: '#FFE0CA',
  info: '#2563EB',
  infoSoft: '#D5E5FF',
  danger: '#C62828',
  dangerSoft: '#FFD9E0',
  border: '#ECE4D8',
  borderStrong: '#DFD5C5',
  overlay: 'rgba(23, 23, 23, 0.45)',
} as const;

export const Pastels = {
  lavender: '#E8D5FF',
  softPink: '#FFD9E0',
  mintGreen: '#D8F1C8',
  skyBlue: '#D5E5FF',
  peach: '#FFE0CA',
  lightCyan: '#D6F3F3',
} as const;

export const PetAvatarPalettes = [
  { bg: '#E8D5FF', tint: '#6C3CE9' },
  { bg: '#FFD9E0', tint: '#C93B5B' },
  { bg: '#D8F1C8', tint: '#2E7D32' },
  { bg: '#D5E5FF', tint: '#2563EB' },
  { bg: '#FFE0CA', tint: '#C8641E' },
  { bg: '#D6F3F3', tint: '#0E7490' },
] as const;

export const PastelCardSequence = [
  { bg: Pastels.lavender, tint: '#5B2DC6' },
  { bg: Pastels.softPink, tint: '#B83353' },
  { bg: Pastels.mintGreen, tint: '#256D29' },
  { bg: Pastels.skyBlue, tint: '#1E52C7' },
  { bg: Pastels.peach, tint: '#B9571B' },
  { bg: Pastels.lightCyan, tint: '#0D687E' },
] as const;
