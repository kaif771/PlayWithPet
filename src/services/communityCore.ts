import type {
  CommentThreadNode,
  CommunityFeedSortMode,
  CommunityGroup,
  CommunityGroupCategory,
  CommunityNotificationItem,
  CommunityNotificationType,
  CommunityPetTag,
  CommunityPostCategory,
  CommunityPostCategoryFilter,
  CommunityProfile,
  ConversationParticipantSummary,
  DirectConversation,
  DirectMessage,
  FirestoreCommunityPost,
  FirestorePostComment,
  GroupPost,
  ModerationStatus,
  ReportReason,
  UserBlockRecord,
  UserFollowRelation,
} from '../types/community';
import type { Pet } from '../types/pet';

export interface CommunityCategoryDefinition {
  id: CommunityPostCategory;
  label: CommunityPostCategory;
  accentColor: string;
  softBg: string;
}

export const COMMUNITY_POST_CATEGORIES: CommunityCategoryDefinition[] = [
  { id: 'General Discussion', label: 'General Discussion', accentColor: '#2563EB', softBg: '#EDF4FF' },
  { id: 'Pet Care', label: 'Pet Care', accentColor: '#36A477', softBg: '#E9F7F1' },
  { id: 'Training Tips', label: 'Training Tips', accentColor: '#D97724', softBg: '#FDF5E6' },
  { id: 'Nutrition', label: 'Nutrition', accentColor: '#0D9488', softBg: '#E6FAF7' },
  { id: 'Pet Stories', label: 'Pet Stories', accentColor: '#E84D4D', softBg: '#FDECEC' },
  { id: 'Questions', label: 'Questions', accentColor: '#7C3AED', softBg: '#F3EEFE' },
  { id: 'Lost & Found', label: 'Lost & Found', accentColor: '#DC2626', softBg: '#FEECEC' },
  { id: 'Adoption', label: 'Adoption', accentColor: '#059669', softBg: '#E8FBF3' },
];

export const COMMUNITY_GROUP_CATEGORIES: CommunityGroupCategory[] = [
  'Dog Owners',
  'Cat Lovers',
  'Puppy Training',
  'Pet Adoption',
  'Pet Health Discussions',
  'Local Pet Communities',
];

export const COMMUNITY_REPORT_REASONS: Array<{
  id: ReportReason;
  label: string;
  description: string;
}> = [
  { id: 'spam', label: 'Spam', description: 'Promotional links, repetitive posts, or scams' },
  { id: 'harassment', label: 'Harassment', description: 'Abusive, threatening, or targeted behavior' },
  { id: 'inappropriate', label: 'Inappropriate content', description: 'Offensive, explicit, or unsafe material' },
  { id: 'misinformation', label: 'Misinformation', description: 'Harmful or misleading pet care advice' },
  { id: 'animal_abuse', label: 'Animal abuse', description: 'Cruelty, neglect, or illegal pet activity' },
  { id: 'other', label: 'Other', description: 'Another safety or community policy concern' },
];

const VALID_POST_CATEGORIES = new Set<string>(
  COMMUNITY_POST_CATEGORIES.map((c) => c.id)
);

const VALID_MODERATION_STATUSES = new Set<ModerationStatus>([
  'active',
  'flagged',
  'removed',
]);

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function asIsoString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      const dt = (value as { toDate: () => Date }).toDate();
      if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
        return dt.toISOString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Strips invisible control characters and excessive consecutive blank lines
 * while keeping normal readable formatting.
 */
export function sanitizeUserText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sanitizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}

export function suggestUsername(displayName: string, uid: string): string {
  const base = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 16);
  const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 4) || 'pet';
  return `${base || 'petparent'}_${suffix}`;
}

export function buildPostLikeId(postId: string, uid: string): string {
  return `${postId.trim()}_${uid.trim()}`;
}

export function buildCommentLikeId(commentId: string, uid: string): string {
  return `comment_${commentId.trim()}_${uid.trim()}`;
}

export function buildFollowId(followerUid: string, followingUid: string): string {
  return `${followerUid.trim()}_${followingUid.trim()}`;
}

export function buildGroupMemberId(groupId: string, userId: string): string {
  return `${groupId.trim()}_${userId.trim()}`;
}

export function buildConversationId(uidA: string, uidB: string): string {
  return [uidA.trim(), uidB.trim()].sort().join('_');
}

export function buildBlockId(blockerUid: string, blockedUid: string): string {
  return `${blockerUid.trim()}_${blockedUid.trim()}`;
}

export function buildReportId(
  targetType: string,
  targetId: string,
  reporterUid: string
): string {
  return `${targetType.trim()}_${targetId.trim()}_${reporterUid.trim()}`;
}

export function validatePostInput(input: {
  content: string;
  category: string;
}): { valid: true; sanitizedContent: string } | { valid: false; message: string } {
  const sanitizedContent = sanitizeUserText(input.content);
  if (sanitizedContent.length < 3) {
    return {
      valid: false,
      message: 'Post content must be at least 3 characters long.',
    };
  }
  if (sanitizedContent.length > 2000) {
    return {
      valid: false,
      message: 'Post content cannot exceed 2,000 characters.',
    };
  }
  if (!VALID_POST_CATEGORIES.has(input.category)) {
    return {
      valid: false,
      message: 'Please select a valid post category.',
    };
  }
  return { valid: true, sanitizedContent };
}

export function validateCommentInput(input: {
  text: string;
}): { valid: true; sanitizedText: string } | { valid: false; message: string } {
  const sanitizedText = sanitizeUserText(input.text);
  if (sanitizedText.length < 1) {
    return {
      valid: false,
      message: 'Comment cannot be empty.',
    };
  }
  if (sanitizedText.length > 1000) {
    return {
      valid: false,
      message: 'Comment cannot exceed 1,000 characters.',
    };
  }
  return { valid: true, sanitizedText };
}

export function validateProfileInput(input: {
  displayName: string;
  username: string;
  bio: string;
}):
  | {
      valid: true;
      sanitizedDisplayName: string;
      sanitizedUsername: string;
      sanitizedBio: string;
    }
  | { valid: false; message: string } {
  const sanitizedDisplayName = sanitizeUserText(input.displayName);
  const sanitizedUsername = sanitizeUsername(input.username);
  const sanitizedBio = sanitizeUserText(input.bio);

  if (sanitizedDisplayName.length < 2 || sanitizedDisplayName.length > 50) {
    return {
      valid: false,
      message: 'Display name must be between 2 and 50 characters.',
    };
  }
  if (sanitizedUsername.length < 3 || sanitizedUsername.length > 24) {
    return {
      valid: false,
      message:
        'Username must be 3-24 characters using letters, numbers, or underscores.',
    };
  }
  if (sanitizedBio.length > 300) {
    return {
      valid: false,
      message: 'Profile description cannot exceed 300 characters.',
    };
  }

  return {
    valid: true,
    sanitizedDisplayName,
    sanitizedUsername,
    sanitizedBio,
  };
}

export function validateGroupInput(input: {
  name: string;
  description: string;
  category: string;
}):
  | {
      valid: true;
      sanitizedName: string;
      sanitizedDescription: string;
      sanitizedCategory: string;
    }
  | { valid: false; message: string } {
  const sanitizedName = sanitizeUserText(input.name);
  const sanitizedDescription = sanitizeUserText(input.description);
  const sanitizedCategory = sanitizeUserText(input.category);

  if (sanitizedName.length < 3 || sanitizedName.length > 60) {
    return {
      valid: false,
      message: 'Group name must be between 3 and 60 characters.',
    };
  }
  if (sanitizedDescription.length < 10 || sanitizedDescription.length > 400) {
    return {
      valid: false,
      message: 'Group description must be between 10 and 400 characters.',
    };
  }
  if (!sanitizedCategory) {
    return {
      valid: false,
      message: 'Please select a group category.',
    };
  }

  return {
    valid: true,
    sanitizedName,
    sanitizedDescription,
    sanitizedCategory,
  };
}

export function validateMessageInput(
  text: string
): { valid: true; sanitizedText: string } | { valid: false; message: string } {
  const sanitizedText = sanitizeUserText(text);
  if (sanitizedText.length < 1) {
    return { valid: false, message: 'Message cannot be empty.' };
  }
  if (sanitizedText.length > 2000) {
    return { valid: false, message: 'Message cannot exceed 2,000 characters.' };
  }
  return { valid: true, sanitizedText };
}

export function buildPublicPetsList(
  pets: Pet[],
  sharePetsConsent: boolean
): CommunityPetTag[] {
  if (!sharePetsConsent) return [];
  return pets
    .filter((p) => !p.isDemo)
    .slice(0, 12)
    .map((p) => ({
      petId: p.id,
      petName: p.name,
      species: p.species,
      breed: p.breed,
    }));
}

export function parsePetTag(raw: unknown): CommunityPetTag | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const petId = asTrimmedString(obj.petId);
  const petName = asTrimmedString(obj.petName);
  if (!petId || !petName) return null;
  return {
    petId,
    petName,
    species: asTrimmedString(obj.species) ?? 'Pet',
    breed: asTrimmedString(obj.breed) ?? '',
  };
}

export function parseCommunityProfileDoc(
  docId: string,
  data: Record<string, unknown>
): CommunityProfile | null {
  const uid = asTrimmedString(data.uid) ?? asTrimmedString(docId);
  const displayName = asTrimmedString(data.displayName);
  const username = asTrimmedString(data.username);
  if (!uid || !displayName || !username) return null;

  const sharePetsConsent = data.sharePetsConsent === true;
  const rawPets = Array.isArray(data.publicPets) ? data.publicPets : [];
  const publicPets = sharePetsConsent
    ? rawPets.map(parsePetTag).filter((x): x is CommunityPetTag => Boolean(x))
    : [];

  return {
    uid,
    displayName,
    username,
    usernameLower:
      asTrimmedString(data.usernameLower)?.toLowerCase() ?? username.toLowerCase(),
    bio: asTrimmedString(data.bio) ?? '',
    photoURL: asTrimmedString(data.photoURL),
    postCount: asNonNegativeInt(data.postCount),
    followerCount: asNonNegativeInt(data.followerCount),
    followingCount: asNonNegativeInt(data.followingCount),
    sharePetsConsent,
    publicPets,
    accountStatus: data.accountStatus === 'restricted' ? 'restricted' : 'active',
    createdAt: asIsoString(data.createdAt) ?? new Date(0).toISOString(),
    updatedAt: asIsoString(data.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function parseCommunityPostDoc(
  docId: string,
  data: Record<string, unknown>
): FirestoreCommunityPost | null {
  const id = asTrimmedString(docId);
  const authorUid = asTrimmedString(data.authorUid);
  const authorName = asTrimmedString(data.authorName);
  const content = asTrimmedString(data.content);
  const rawCategory = asTrimmedString(data.category);
  const rawStatus = asTrimmedString(data.moderationStatus) as ModerationStatus | null;

  if (!id || !authorUid || !authorName || !content || !rawCategory) return null;
  if (!VALID_POST_CATEGORIES.has(rawCategory)) return null;

  const moderationStatus: ModerationStatus =
    rawStatus && VALID_MODERATION_STATUSES.has(rawStatus) ? rawStatus : 'active';
  if (moderationStatus === 'removed') return null;

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();

  return {
    id,
    authorUid,
    authorName,
    authorUsername: asTrimmedString(data.authorUsername) ?? 'petparent',
    authorPhotoURL: asTrimmedString(data.authorPhotoURL),
    category: rawCategory as CommunityPostCategory,
    content,
    petSummary: parsePetTag(data.petSummary),
    likeCount: asNonNegativeInt(data.likeCount),
    commentCount: asNonNegativeInt(data.commentCount),
    moderationStatus,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parsePostCommentDoc(
  docId: string,
  data: Record<string, unknown>
): FirestorePostComment | null {
  const id = asTrimmedString(docId);
  const postId = asTrimmedString(data.postId);
  const authorUid = asTrimmedString(data.authorUid);
  const authorName = asTrimmedString(data.authorName);
  const text = asTrimmedString(data.text);
  const rawStatus = asTrimmedString(data.moderationStatus) as ModerationStatus | null;

  if (!id || !postId || !authorUid || !authorName || !text) return null;
  const moderationStatus: ModerationStatus =
    rawStatus && VALID_MODERATION_STATUSES.has(rawStatus) ? rawStatus : 'active';
  if (moderationStatus === 'removed') return null;

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();
  return {
    id,
    postId,
    parentCommentId: asTrimmedString(data.parentCommentId),
    authorUid,
    authorName,
    authorPhotoURL: asTrimmedString(data.authorPhotoURL),
    text,
    likeCount: asNonNegativeInt(data.likeCount),
    replyCount: asNonNegativeInt(data.replyCount),
    moderationStatus,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseCommunityGroupDoc(
  docId: string,
  data: Record<string, unknown>
): CommunityGroup | null {
  const id = asTrimmedString(docId);
  const name = asTrimmedString(data.name);
  const description = asTrimmedString(data.description);
  const creatorUid = asTrimmedString(data.creatorUid);
  const rawStatus = asTrimmedString(data.moderationStatus) as ModerationStatus | null;

  if (!id || !name || !description || !creatorUid) return null;
  const moderationStatus: ModerationStatus =
    rawStatus && VALID_MODERATION_STATUSES.has(rawStatus) ? rawStatus : 'active';
  if (moderationStatus === 'removed') return null;

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();
  return {
    id,
    name,
    description,
    category: asTrimmedString(data.category) ?? 'Local Pet Communities',
    creatorUid,
    creatorName: asTrimmedString(data.creatorName) ?? 'PlayWithPet Member',
    memberCount: asNonNegativeInt(data.memberCount),
    postCount: asNonNegativeInt(data.postCount),
    isPublic: data.isPublic !== false,
    moderationStatus,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseGroupPostDoc(
  docId: string,
  data: Record<string, unknown>
): GroupPost | null {
  const id = asTrimmedString(docId);
  const groupId = asTrimmedString(data.groupId);
  const authorUid = asTrimmedString(data.authorUid);
  const authorName = asTrimmedString(data.authorName);
  const content = asTrimmedString(data.content);
  const rawStatus = asTrimmedString(data.moderationStatus) as ModerationStatus | null;

  if (!id || !groupId || !authorUid || !authorName || !content) return null;
  const moderationStatus: ModerationStatus =
    rawStatus && VALID_MODERATION_STATUSES.has(rawStatus) ? rawStatus : 'active';
  if (moderationStatus === 'removed') return null;

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();
  return {
    id,
    groupId,
    groupName: asTrimmedString(data.groupName) ?? 'Community Group',
    authorUid,
    authorName,
    authorPhotoURL: asTrimmedString(data.authorPhotoURL),
    content,
    petSummary: parsePetTag(data.petSummary),
    likeCount: asNonNegativeInt(data.likeCount),
    commentCount: asNonNegativeInt(data.commentCount),
    moderationStatus,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseConversationDoc(
  docId: string,
  data: Record<string, unknown>
): DirectConversation | null {
  const id = asTrimmedString(docId);
  const participantUids = Array.isArray(data.participantUids)
    ? data.participantUids.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];
  if (!id || participantUids.length < 2) return null;

  const participantProfiles: Record<string, ConversationParticipantSummary> = {};
  if (data.participantProfiles && typeof data.participantProfiles === 'object') {
    for (const [uid, raw] of Object.entries(
      data.participantProfiles as Record<string, unknown>
    )) {
      if (raw && typeof raw === 'object') {
        const entry = raw as Record<string, unknown>;
        participantProfiles[uid] = {
          displayName: asTrimmedString(entry.displayName) ?? 'Pet Parent',
          photoURL: asTrimmedString(entry.photoURL),
        };
      }
    }
  }

  const unreadCounts: Record<string, number> = {};
  if (data.unreadCounts && typeof data.unreadCounts === 'object') {
    for (const [uid, count] of Object.entries(
      data.unreadCounts as Record<string, unknown>
    )) {
      unreadCounts[uid] = asNonNegativeInt(count);
    }
  }

  const createdAt = asIsoString(data.createdAt) ?? new Date(0).toISOString();
  return {
    id,
    participantUids,
    participantProfiles,
    lastMessageText: asTrimmedString(data.lastMessageText) ?? '',
    lastMessageSenderUid: asTrimmedString(data.lastMessageSenderUid) ?? '',
    lastMessageAt: asIsoString(data.lastMessageAt) ?? createdAt,
    unreadCounts,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function parseMessageDoc(
  docId: string,
  conversationId: string,
  data: Record<string, unknown>
): DirectMessage | null {
  const id = asTrimmedString(docId);
  const senderUid = asTrimmedString(data.senderUid);
  const text = asTrimmedString(data.text);
  if (!id || !conversationId || !senderUid || !text) return null;

  return {
    id,
    conversationId,
    senderUid,
    senderName: asTrimmedString(data.senderName) ?? 'Pet Parent',
    text,
    createdAt: asIsoString(data.createdAt) ?? new Date(0).toISOString(),
  };
}

export function parseFollowDoc(
  docId: string,
  data: Record<string, unknown>
): UserFollowRelation | null {
  const id = asTrimmedString(docId);
  const followerUid = asTrimmedString(data.followerUid);
  const followingUid = asTrimmedString(data.followingUid);
  if (!id || !followerUid || !followingUid) return null;

  return {
    id,
    followerUid,
    followingUid,
    followerName: asTrimmedString(data.followerName) ?? 'Pet Parent',
    followerPhotoURL: asTrimmedString(data.followerPhotoURL),
    followingName: asTrimmedString(data.followingName) ?? 'Pet Parent',
    followingPhotoURL: asTrimmedString(data.followingPhotoURL),
    createdAt: asIsoString(data.createdAt) ?? new Date(0).toISOString(),
  };
}

export function parseBlockDoc(
  docId: string,
  data: Record<string, unknown>
): UserBlockRecord | null {
  const id = asTrimmedString(docId);
  const blockerUid = asTrimmedString(data.blockerUid);
  const blockedUid = asTrimmedString(data.blockedUid);
  if (!id || !blockerUid || !blockedUid) return null;

  return {
    id,
    blockerUid,
    blockedUid,
    blockedDisplayName:
      asTrimmedString(data.blockedDisplayName) ?? 'Blocked Member',
    createdAt: asIsoString(data.createdAt) ?? new Date(0).toISOString(),
  };
}

export function parseNotificationDoc(
  docId: string,
  data: Record<string, unknown>
): CommunityNotificationItem | null {
  const id = asTrimmedString(docId);
  const recipientUid = asTrimmedString(data.recipientUid);
  const actorUid = asTrimmedString(data.actorUid);
  const title = asTrimmedString(data.title);
  const body = asTrimmedString(data.body);
  const type = asTrimmedString(data.type) as CommunityNotificationType | null;
  if (!id || !recipientUid || !actorUid || !title || !body || !type) return null;

  return {
    id,
    recipientUid,
    actorUid,
    actorName: asTrimmedString(data.actorName) ?? 'Pet Parent',
    type,
    targetId: asTrimmedString(data.targetId) ?? '',
    title,
    body,
    read: data.read === true,
    createdAt: asIsoString(data.createdAt) ?? new Date(0).toISOString(),
  };
}

export function filterAndSortCommunityPosts(
  posts: FirestoreCommunityPost[],
  options: {
    sortMode: CommunityFeedSortMode;
    category: CommunityPostCategoryFilter;
    query: string;
    followingUids: Set<string>;
    blockedUids: Set<string>;
  }
): FirestoreCommunityPost[] {
  const q = options.query.trim().toLowerCase();

  const filtered = posts.filter((post) => {
    if (options.blockedUids.has(post.authorUid)) return false;
    if (post.moderationStatus === 'removed') return false;
    if (
      options.sortMode === 'following' &&
      !options.followingUids.has(post.authorUid)
    ) {
      return false;
    }
    if (options.category !== 'All' && post.category !== options.category) {
      return false;
    }
    if (!q) return true;

    const haystacks = [
      post.content,
      post.authorName,
      post.authorUsername,
      post.category,
      post.petSummary?.petName ?? '',
      post.petSummary?.breed ?? '',
    ];
    return haystacks.some((h) => h.toLowerCase().includes(q));
  });

  if (options.sortMode === 'popular') {
    return [...filtered].sort((a, b) => {
      const scoreA = a.likeCount * 2 + a.commentCount * 3;
      const scoreB = b.likeCount * 2 + b.commentCount * 3;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function buildNestedCommentsTree(
  comments: FirestorePostComment[],
  blockedUids: Set<string> = new Set()
): CommentThreadNode[] {
  const visible = comments.filter(
    (c) => c.moderationStatus !== 'removed' && !blockedUids.has(c.authorUid)
  );
  const topLevel = visible
    .filter((c) => !c.parentCommentId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const repliesByParent = new Map<string, FirestorePostComment[]>();
  for (const comment of visible) {
    if (!comment.parentCommentId) continue;
    const list = repliesByParent.get(comment.parentCommentId) ?? [];
    list.push(comment);
    repliesByParent.set(comment.parentCommentId, list);
  }

  for (const list of repliesByParent.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  return topLevel.map((comment) => ({
    comment,
    replies: repliesByParent.get(comment.id) ?? [],
  }));
}

export function filterCommunityGroups(
  groups: CommunityGroup[],
  query: string,
  blockedUids: Set<string> = new Set()
): CommunityGroup[] {
  const q = query.trim().toLowerCase();
  return groups
    .filter((g) => {
      if (g.moderationStatus === 'removed') return false;
      if (blockedUids.has(g.creatorUid)) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (b.memberCount !== a.memberCount) return b.memberCount - a.memberCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export function formatRelativeTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Recently';
  const diffMs = Date.now() - parsed.getTime();
  if (diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return parsed.toLocaleDateString();
}
