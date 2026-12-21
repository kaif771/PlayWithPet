export type PetSpecies = 'Dog' | 'Cat' | 'Bird' | 'Rabbit' | 'Other';
export type PetType = PetSpecies;
export type PetGender = 'Male' | 'Female' | 'Unknown';
export type WeightUnit = 'kg' | 'lbs';

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  dateOfBirth: string; // YYYY-MM-DD
  gender: PetGender;
  weight: number;
  weightUnit: WeightUnit;
  color: string | null;
  photoUri: string | null;
  notes: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePetInput {
  name: string;
  species: PetSpecies;
  breed: string;
  dateOfBirth: string;
  gender: PetGender;
  weight: number;
  weightUnit: WeightUnit;
  color?: string | null;
  photoUri?: string | null;
  notes?: string | null;
  isDemo?: boolean;
}

export interface UpdatePetInput {
  name: string;
  species: PetSpecies;
  breed: string;
  dateOfBirth: string;
  gender: PetGender;
  weight: number;
  weightUnit: WeightUnit;
  color?: string | null;
  photoUri?: string | null;
  notes?: string | null;
}
