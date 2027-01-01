export const Palette = {
  primary: '#E99000',
  primaryDark: '#C97A00',
  primarySoft: '#FFF3DC',
  background: '#F8F3EA',
  creamSurface: '#FAF6EE',
  white: '#FFFFFF',
  charcoal: '#252525',
  blackNav: '#161616',
  accent: '#E99000',
  accentSoft: '#FFE6D4',
  mutedText: '#777777',
  secondaryText: '#524F4A',
  success: '#2E8B57',
  successSoft: '#E3F5D8',
  warning: '#C97A00',
  warningSoft: '#FFE6D4',
  info: '#2563EB',
  infoSoft: '#E3ECFF',
  danger: '#C62828',
  dangerSoft: '#FDE2E6',
  border: '#EAE1D3',
  borderStrong: '#D8CCBA',
  overlay: 'rgba(23, 23, 23, 0.48)',
} as const;

export const Pastels = {
  lavender: '#EDE1FF',
  softPink: '#FFE2E8',
  mintGreen: '#E1F4D5',
  skyBlue: '#DFE9FF',
  peach: '#FFE6D5',
  lightCyan: '#DDF4F4',
} as const;

export const PetAvatarPalettes = [
  { bg: '#EDE1FF', tint: '#6236D6' },
  { bg: '#FFE2E8', tint: '#BD3353' },
  { bg: '#E1F4D5', tint: '#287230' },
  { bg: '#DFE9FF', tint: '#2359D1' },
  { bg: '#FFE6D5', tint: '#BD5D1B' },
  { bg: '#DDF4F4', tint: '#0E7490' },
] as const;

export const PastelCardSequence = [
  { bg: Pastels.lavender, tint: '#572CC0' },
  { bg: Pastels.softPink, tint: '#B2304F' },
  { bg: Pastels.mintGreen, tint: '#246A28' },
  { bg: Pastels.skyBlue, tint: '#1E52C7' },
  { bg: Pastels.peach, tint: '#B35318' },
  { bg: Pastels.lightCyan, tint: '#0D687E' },
] as const;
