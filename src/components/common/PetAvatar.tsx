import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Palette, PetAvatarPalettes } from '@/constants/colors';
import { getSpeciesPortrait } from '@/constants/petAssets';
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
  const radius = Math.round(size * 0.34);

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
      <Image
        source={
          canDisplayImage && photoUri
            ? { uri: photoUri }
            : getSpeciesPortrait(type)
        }
        style={{
          width: size,
          height: size,
          borderRadius: radius,
        }}
        resizeMode="cover"
        onError={() => setImageError(true)}
        accessibilityLabel={`Photo of ${name}`}
      />

      {showInitialBadge ? (
        <View style={[styles.badge, { backgroundColor: Palette.charcoal }]}>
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
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.white,
  },
  badgeText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: '800',
  },
});
