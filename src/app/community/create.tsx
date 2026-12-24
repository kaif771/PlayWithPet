import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { COMMUNITY_POST_CATEGORIES } from '@/services/communityCore';
import {
  createCommunityPost,
  getCommunityPostById,
  updateCommunityPost,
} from '@/services/communityFeedService';
import {
  createGroupPost,
  getCommunityGroupById,
} from '@/services/communityGroupService';
import type { CommunityGroup, CommunityPostCategory } from '@/types/community';

export default function CreateCommunityPostScreen() {
  const router = useRouter();
  const { pets } = useApp();
  const params = useLocalSearchParams<{
    editPostId?: string;
    groupId?: string;
    groupName?: string;
  }>();

  const editPostId =
    typeof params.editPostId === 'string' ? params.editPostId : '';
  const groupId = typeof params.groupId === 'string' ? params.groupId : '';
  const groupNameParam =
    typeof params.groupName === 'string' ? params.groupName : '';

  const [category, setCategory] =
    useState<CommunityPostCategory>('General Discussion');
  const [content, setContent] = useState('');
  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [targetGroup, setTargetGroup] = useState<CommunityGroup | null>(null);
  const [loadingInit, setLoadingInit] = useState(
    Boolean(editPostId || groupId)
  );
  const [submitting, setSubmitting] = useState(false);

  const nonDemoPets = pets.filter((p) => !p.isDemo);
  const selectablePets = nonDemoPets.length > 0 ? nonDemoPets : pets;

  useEffect(() => {
    let active = true;
    async function loadExisting() {
      if (!editPostId && !groupId) return;
      setLoadingInit(true);
      try {
        if (editPostId) {
          const existing = await getCommunityPostById(editPostId);
          if (active && existing) {
            setCategory(existing.category);
            setContent(existing.content);
            setSelectedPetId(existing.petSummary?.petId ?? null);
          }
        }
        if (groupId) {
          const grp = await getCommunityGroupById(groupId);
          if (active) setTargetGroup(grp);
        }
      } catch (error) {
        if (active) {
          Alert.alert(
            'Unable to Load',
            error instanceof Error ? error.message : 'Please try again.'
          );
        }
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    loadExisting();
    return () => {
      active = false;
    };
  }, [editPostId, groupId]);

  const handlePublish = async () => {
    setSubmitting(true);
    const chosenPet =
      selectablePets.find((p) => p.id === selectedPetId) ?? null;

    try {
      if (editPostId) {
        await updateCommunityPost(editPostId, {
          category,
          content,
          selectedPet: chosenPet,
        });
      } else if (groupId) {
        const grp = targetGroup ?? (await getCommunityGroupById(groupId));
        if (!grp) {
          throw new Error('Selected group could not be found.');
        }
        await createGroupPost({
          group: grp,
          content,
          selectedPet: chosenPet,
        });
      } else {
        await createCommunityPost({
          category,
          content,
          selectedPet: chosenPet,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert(
        'Cannot Save Post',
        error instanceof Error ? error.message : 'Please check your post text.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Close composer"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>
          {editPostId
            ? 'Edit Post'
            : groupId
              ? 'New Group Post'
              : 'Create Community Post'}
        </Text>
      </View>

      {loadingInit ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {groupId ? (
            <View style={styles.groupBanner}>
              <Ionicons name="people" size={18} color={Palette.primary} />
              <Text style={styles.groupBannerText}>
                Posting to {targetGroup?.name || groupNameParam || 'Group'}
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.label}>Category</Text>
              <View style={styles.chipsWrap}>
                {COMMUNITY_POST_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategory(cat.id)}
                      accessibilityRole="button"
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.card}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Your Message</Text>
              <Text style={styles.charCount}>{content.length}/2000</Text>
            </View>
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="Share a pet story, nutrition tip, training win, or ask a question..."
              placeholderTextColor={Palette.mutedText}
              multiline
              maxLength={2000}
              style={styles.textArea}
            />
            <Badge
              label="Text-only posts keep PlayWithPet fast & Firebase Spark free"
              tone="info"
            />
          </View>

          {selectablePets.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.label}>Optional Pet Tag</Text>
              <Text style={styles.helperText}>
                Only pet name, species, and breed are shared. Health records stay private on your device.
              </Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => setSelectedPetId(null)}
                  style={[
                    styles.chip,
                    selectedPetId === null && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedPetId === null && styles.chipTextActive,
                    ]}
                  >
                    None
                  </Text>
                </Pressable>
                {selectablePets.map((pet) => {
                  const active = selectedPetId === pet.id;
                  return (
                    <Pressable
                      key={pet.id}
                      onPress={() => setSelectedPetId(pet.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {pet.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <AppButton
            title={
              submitting
                ? 'Saving...'
                : editPostId
                  ? 'Save Changes'
                  : 'Publish Post'
            }
            iconName="send-outline"
            loading={submitting}
            onPress={handlePublish}
            fullWidth
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  groupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primarySoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  groupBannerText: {
    ...Typography.bodyMedium,
    color: Palette.primaryDark,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  charCount: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  helperText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  chipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  chipText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  chipTextActive: {
    color: Palette.white,
  },
  textArea: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: 150,
    textAlignVertical: 'top',
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
});
