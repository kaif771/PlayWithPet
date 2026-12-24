import type { Timestamp } from 'firebase/firestore';

export type CommunityPostCategory =
  | 'General Discussion'
  | 'Pet Care'
  | 'Training Tips'
  | 'Nutrition'
  | 'Pet Stories'
  | 'Questions'
  | 'Lost & Found'
  | 'Adoption';

export type CommunityPostCategoryFilter = 'All' | CommunityPostCategory;

export type CommunityFeedSortMode = 'latest' | 'following' | 'popular';

export type ModerationStatus = 'active' | 'flagged' | 'removed';

export type ReportTargetType =
  | 'post'
  | 'comment'
  | 'profile'
  | 'group'
  | 'groupPost';

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'inappropriate'
  | 'misinformation'
  | 'animal_abuse'
  | 'other';

export type CommunityNotificationType =
  | 'follow'
  | 'comment'
  | 'reply'
  | 'group_post'
  | 'message';

export interface CommunityPetTag {
  petId: string;
  petName: string;
  species: string;
  breed: string;
}

export interface CommunityProfile {
  uid: string;
  displayName: string;
  username: string;
  usernameLower: string;
  bio: string;
  photoURL: string | null;
  postCount: number;
  followerCount: number;
  followingCount: number;
  sharePetsConsent: boolean;
  publicPets: CommunityPetTag[];
  accountStatus: 'active' | 'restricted';
  createdAt: string;
  updatedAt: string;
}

export interface FirestoreCommunityPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string | null;
  category: CommunityPostCategory;
  content: string;
  petSummary: CommunityPetTag | null;
  likeCount: number;
  commentCount: number;
  moderationStatus: ModerationStatus;
  likedByMe?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FirestorePostComment {
  id: string;
  postId: string;
  parentCommentId: string | null;
  authorUid: string;
  authorName: string;
  authorPhotoURL: string | null;
  text: string;
  likeCount: number;
  replyCount: number;
  moderationStatus: ModerationStatus;
  likedByMe?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentThreadNode {
  comment: FirestorePostComment;
  replies: FirestorePostComment[];
}

export interface UserFollowRelation {
  id: string;
  followerUid: string;
  followingUid: string;
  followerName: string;
  followerPhotoURL: string | null;
  followingName: string;
  followingPhotoURL: string | null;
  createdAt: string;
}

export type CommunityGroupCategory =
  | 'Dog Owners'
  | 'Cat Lovers'
  | 'Puppy Training'
  | 'Pet Adoption'
  | 'Pet Health Discussions'
  | 'Local Pet Communities';

export interface CommunityGroup {
  id: string;
  name: string;
  description: string;
  category: CommunityGroupCategory | string;
  creatorUid: string;
  creatorName: string;
  memberCount: number;
  postCount: number;
  isPublic: boolean;
  moderationStatus: ModerationStatus;
  isMember?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

export interface GroupPost {
  id: string;
  groupId: string;
  groupName: string;
  authorUid: string;
  authorName: string;
  authorPhotoURL: string | null;
  content: string;
  petSummary: CommunityPetTag | null;
  likeCount: number;
  commentCount: number;
  moderationStatus: ModerationStatus;
  likedByMe?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationParticipantSummary {
  displayName: string;
  photoURL: string | null;
}

export interface DirectConversation {
  id: string;
  participantUids: string[];
  participantProfiles: Record<string, ConversationParticipantSummary>;
  lastMessageText: string;
  lastMessageSenderUid: string;
  lastMessageAt: string;
  unreadCounts: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface ContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorUid: string | null;
  reason: ReportReason;
  details: string | null;
  reporterUid: string;
  status: 'pending';
  createdAt: Timestamp | string;
}

export interface UserBlockRecord {
  id: string;
  blockerUid: string;
  blockedUid: string;
  blockedDisplayName: string;
  createdAt: string;
}

export interface CommunityNotificationItem {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  type: CommunityNotificationType;
  targetId: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
