import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { PetAvatarPalettes } from '@/constants/colors';
import { isLocalMediaAccessible } from '@/services/imageService';
import { PetType } from '@/types';

interface PetAvatarProps {
  name: string;
  type: PetType;
  photoUri?: string | null;
  paletteIndex?: number;
  size?: number;
  showInitialBadge?: boolean;
}

function getPetIcon(
  type: PetType
): React.ComponentProps<typeof MaterialCommunityIcons>['name'] {
  switch (type) {
    case 'Dog':
      return 'dog';
    case 'Cat':
      return 'cat';
    case 'Bird':
      return 'bird';
    case 'Rabbit':
      return 'rabbit';
    default:
      return 'paw';
  }
}

export function getPaletteIndexFromId(idOrName: string): number {
  let sum = 0;
  for (let i = 0; i < idOrName.length; i += 1) {
    sum += idOrName.charCodeAt(i);
  }
  return sum % PetAvatarPalettes.length;
}

export function PetAvatar({
  name,
  type,
  photoUri,
  paletteIndex,
  size = 56,
  showInitialBadge = false,
}: PetAvatarProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [photoUri]);

  const resolvedIndex = paletteIndex ?? getPaletteIndexFromId(name);
  const palette = PetAvatarPalettes[resolvedIndex % PetAvatarPalettes.length];
  const initial = name.trim().charAt(0).toUpperCase() || 'P';
  const radius = Math.round(size * 0.32);

  const canDisplayImage =
    Boolean(photoUri) && !imageError && isLocalMediaAccessible(photoUri);

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: palette.bg,
        },
      ]}
    >
      {canDisplayImage && photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={{
            width: size,
            height: size,
            borderRadius: radius,
          }}
          onError={() => setImageError(true)}
          accessibilityLabel={`Photo of ${name}`}
        />
      ) : (
        <MaterialCommunityIcons
          name={getPetIcon(type)}
          size={Math.round(size * 0.52)}
          color={palette.tint}
        />
      )}

      {showInitialBadge ? (
        <View style={[styles.badge, { backgroundColor: palette.tint }]}>
          <Text style={styles.badgeText}>{initial}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
