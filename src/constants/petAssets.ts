import type { ImageSourcePropType } from 'react-native';

export const PET_BUNDLED_IMAGES = {
  hero: require('../../assets/images/pets/hero-pets.jpg') as ImageSourcePropType,
  dog: require('../../assets/images/pets/dog-portrait.jpg') as ImageSourcePropType,
  cat: require('../../assets/images/pets/cat-portrait.jpg') as ImageSourcePropType,
  smallPets: require('../../assets/images/pets/small-pets-portrait.jpg') as ImageSourcePropType,
} as const;

export function getSpeciesPortrait(species: string): ImageSourcePropType {
  switch (species) {
    case 'Dog':
      return PET_BUNDLED_IMAGES.dog;
    case 'Cat':
      return PET_BUNDLED_IMAGES.cat;
    case 'Bird':
    case 'Rabbit':
      return PET_BUNDLED_IMAGES.smallPets;
    default:
      return PET_BUNDLED_IMAGES.dog;
  }
}
