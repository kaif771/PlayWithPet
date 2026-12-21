import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PetAvatarPalettes } from '@/constants/colors';
import { PetType } from '@/types';

interface PetAvatarProps {
  name: string;
  type: PetType;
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

export function PetAvatar({
  name,
  type,
  paletteIndex = 0,
  size = 56,
  showInitialBadge = false,
}: PetAvatarProps) {
  const palette = PetAvatarPalettes[paletteIndex % PetAvatarPalettes.length];
  const initial = name.trim().charAt(0).toUpperCase() || 'P';

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: palette.bg,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={getPetIcon(type)}
        size={Math.round(size * 0.52)}
        color={palette.tint}
      />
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
