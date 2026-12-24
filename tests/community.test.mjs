import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  COMMUNITY_GROUP_CATEGORIES,
  COMMUNITY_POST_CATEGORIES,
  COMMUNITY_REPORT_REASONS,
  buildBlockId,
  buildCommentLikeId,
  buildConversationId,
  buildFollowId,
  buildGroupMemberId,
  buildNestedCommentsTree,
  buildPostLikeId,
  buildPublicPetsList,
  buildReportId,
  filterAndSortCommunityPosts,
  filterCommunityGroups,
  parseCommunityGroupDoc,
  parseCommunityPostDoc,
  parseCommunityProfileDoc,
  parseConversationDoc,
  parseMessageDoc,
  parseNotificationDoc,
  sanitizeUserText,
  validateCommentInput,
  validateGroupInput,
  validateMessageInput,
  validatePostInput,
  validateProfileInput,
} = require('../.tmp-test/services/communityCore.js');

test('1. Post validation, sanitization, and moderation status filtering', () => {
  assert.equal(COMMUNITY_POST_CATEGORIES.length, 8);
  assert.equal(
    sanitizeUserText('  Hello\u200B\r\n\r\n\r\nWorld!  '),
    'Hello\n\nWorld!'
  );

  assert.equal(
    validatePostInput({ content: 'Hi', category: 'Pet Care' }).valid,
    false
  );
  assert.equal(
    validatePostInput({ content: 'Helpful tip!', category: 'Invalid' }).valid,
    false
  );
  const ok = validatePostInput({
    content: '  Morning walk tip for puppies!  ',
    category: 'Training Tips',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitizedContent, 'Morning walk tip for puppies!');

  assert.equal(
    parseCommunityPostDoc('p-removed', {
      authorUid: 'u1',
      authorName: 'Alex',
      category: 'Pet Care',
      content: 'Removed content',
      moderationStatus: 'removed',
    }),
    null
  );
});

test('2. Deterministic IDs prevent duplicate likes, follows, group joins, blocks, and reports', () => {
  assert.equal(buildPostLikeId('post-1', 'uid-A'), 'post-1_uid-A');
  assert.equal(buildCommentLikeId('cmt-1', 'uid-A'), 'comment_cmt-1_uid-A');
  assert.equal(buildFollowId('uid-A', 'uid-B'), 'uid-A_uid-B');
  assert.equal(buildGroupMemberId('grp-1', 'uid-A'), 'grp-1_uid-A');
  assert.equal(buildBlockId('uid-A', 'uid-B'), 'uid-A_uid-B');
  assert.equal(buildReportId('post', 'post-1', 'uid-A'), 'post_post-1_uid-A');

  assert.equal(
    buildConversationId('uid-Z', 'uid-A'),
    buildConversationId('uid-A', 'uid-Z')
  );
});

test('3. Comments validation and nested replies tree hides blocked authors', () => {
  assert.equal(validateCommentInput({ text: '   ' }).valid, false);
  assert.equal(validateCommentInput({ text: 'Great advice!' }).valid, true);

  const tree = buildNestedCommentsTree(
    [
      {
        id: 'c1',
        postId: 'p1',
        parentCommentId: null,
        authorUid: 'u1',
        authorName: 'Sam',
        authorPhotoURL: null,
        text: 'Parent comment',
        likeCount: 1,
        replyCount: 1,
        moderationStatus: 'active',
        createdAt: '2026-05-01T10:00:00.000Z',
        updatedAt: '2026-05-01T10:00:00.000Z',
      },
      {
        id: 'c2',
        postId: 'p1',
        parentCommentId: 'c1',
        authorUid: 'u2',
        authorName: 'Priya',
        authorPhotoURL: null,
        text: 'Reply from Priya',
        likeCount: 0,
        replyCount: 0,
        moderationStatus: 'active',
        createdAt: '2026-05-01T10:05:00.000Z',
        updatedAt: '2026-05-01T10:05:00.000Z',
      },
      {
        id: 'c3',
        postId: 'p1',
        parentCommentId: 'c1',
        authorUid: 'u-blocked',
        authorName: 'Spammer',
        authorPhotoURL: null,
        text: 'Spam reply',
        likeCount: 0,
        replyCount: 0,
        moderationStatus: 'active',
        createdAt: '2026-05-01T10:06:00.000Z',
        updatedAt: '2026-05-01T10:06:00.000Z',
      },
    ],
    new Set(['u-blocked'])
  );

  assert.equal(tree.length, 1);
  assert.equal(tree[0].comment.id, 'c1');
  assert.equal(tree[0].replies.length, 1);
  assert.equal(tree[0].replies[0].id, 'c2');
});

test('4. Community profile privacy strips pets without consent and excludes demo pets', () => {
  const samplePets = [
    {
      id: 'pet-1',
      name: 'Rocky',
      species: 'Dog',
      breed: 'Indie',
      isDemo: false,
    },
    {
      id: 'pet-demo',
      name: 'Bruno',
      species: 'Dog',
      breed: 'Golden Retriever',
      isDemo: true,
    },
  ];

  assert.deepEqual(buildPublicPetsList(samplePets, false), []);
  const consented = buildPublicPetsList(samplePets, true);
  assert.equal(consented.length, 1);
  assert.deepEqual(consented[0], {
    petId: 'pet-1',
    petName: 'Rocky',
    species: 'Dog',
    breed: 'Indie',
  });

  const parsedNoConsent = parseCommunityProfileDoc('u1', {
    uid: 'u1',
    displayName: 'Alex',
    username: 'alex_pet',
    sharePetsConsent: false,
    publicPets: [{ petId: 'pet-1', petName: 'Rocky', species: 'Dog', breed: 'Indie' }],
  });
  assert.ok(parsedNoConsent);
  assert.deepEqual(parsedNoConsent.publicPets, []);

  assert.equal(
    validateProfileInput({ displayName: 'A', username: 'ab', bio: '' }).valid,
    false
  );
  assert.equal(
    validateProfileInput({
      displayName: 'Alex M.',
      username: 'Alex_01!',
      bio: 'Dog parent',
    }).sanitizedUsername,
    'alex_01'
  );
});

test('5. Feed filtering supports Latest, Following, Popular, search, categories, and blocking', () => {
  const posts = [
    parseCommunityPostDoc('p1', {
      authorUid: 'u1',
      authorName: 'Asha',
      authorUsername: 'asha',
      category: 'Nutrition',
      content: 'Homemade pumpkin treat recipe',
      likeCount: 2,
      commentCount: 0,
      moderationStatus: 'active',
      createdAt: '2026-05-01T10:00:00.000Z',
    }),
    parseCommunityPostDoc('p2', {
      authorUid: 'u2',
      authorName: 'Rohan',
      authorUsername: 'rohan',
      category: 'Training Tips',
      content: 'Leash training milestone today',
      likeCount: 10,
      commentCount: 3,
      moderationStatus: 'active',
      createdAt: '2026-05-01T08:00:00.000Z',
    }),
    parseCommunityPostDoc('p3', {
      authorUid: 'u-blocked',
      authorName: 'Bad Actor',
      authorUsername: 'bad',
      category: 'General Discussion',
      content: 'Blocked message',
      likeCount: 99,
      commentCount: 50,
      moderationStatus: 'active',
      createdAt: '2026-05-01T12:00:00.000Z',
    }),
  ];

  const popular = filterAndSortCommunityPosts(posts, {
    sortMode: 'popular',
    category: 'All',
    query: '',
    followingUids: new Set(['u1']),
    blockedUids: new Set(['u-blocked']),
  });
  assert.deepEqual(
    popular.map((p) => p.id),
    ['p2', 'p1']
  );

  const following = filterAndSortCommunityPosts(posts, {
    sortMode: 'following',
    category: 'All',
    query: '',
    followingUids: new Set(['u1']),
    blockedUids: new Set(['u-blocked']),
  });
  assert.deepEqual(
    following.map((p) => p.id),
    ['p1']
  );

  const searched = filterAndSortCommunityPosts(posts, {
    sortMode: 'latest',
    category: 'Nutrition',
    query: 'pumpkin',
    followingUids: new Set(),
    blockedUids: new Set(),
  });
  assert.deepEqual(
    searched.map((p) => p.id),
    ['p1']
  );
});

test('6. Groups, messaging, and notifications validation & parsing', () => {
  assert.equal(COMMUNITY_GROUP_CATEGORIES.includes('Dog Owners'), true);
  assert.equal(COMMUNITY_REPORT_REASONS.length, 6);

  assert.equal(
    validateGroupInput({
      name: 'Hi',
      description: 'Short',
      category: 'Dog Owners',
    }).valid,
    false
  );

  const g1 = parseCommunityGroupDoc('grp-1', {
    name: 'Mumbai Dog Owners',
    description: 'Walk meetups and vet recommendations across Mumbai.',
    category: 'Dog Owners',
    creatorUid: 'u1',
    memberCount: 5,
    postCount: 2,
    moderationStatus: 'active',
  });
  assert.ok(g1);
  assert.equal(filterCommunityGroups([g1], 'mumbai').length, 1);
  assert.equal(filterCommunityGroups([g1], 'mumbai', new Set(['u1'])).length, 0);

  assert.equal(validateMessageInput('   ').valid, false);
  const conv = parseConversationDoc('u1_u2', {
    participantUids: ['u1', 'u2'],
    lastMessageText: 'Hello!',
    unreadCounts: { u1: 0, u2: 1 },
  });
  assert.ok(conv);
  const msg = parseMessageDoc('m1', 'u1_u2', {
    senderUid: 'u1',
    senderName: 'Asha',
    text: 'Hello!',
  });
  assert.ok(msg);

  const notif = parseNotificationDoc('n1', {
    recipientUid: 'u2',
    actorUid: 'u1',
    actorName: 'Asha',
    type: 'follow',
    targetId: 'u1',
    title: 'New follower',
    body: 'Asha started following you',
    read: false,
  });
  assert.ok(notif);
});

test('7. Zero fake mock posts remain and firestore.rules secures all Phase 5 collections', () => {
  const mockPostsFile = fs.readFileSync(
    path.join(process.cwd(), 'src', 'data', 'mockPosts.ts'),
    'utf8'
  );
  assert.equal(mockPostsFile.includes('export const MOCK_POSTS: CommunityPost[] = [];'), true);

  const rulesText = fs.readFileSync(
    path.join(process.cwd(), 'firestore.rules'),
    'utf8'
  );
  const requiredPaths = [
    'communityProfiles/{uid}',
    'communityPosts/{postId}',
    'postLikes/{likeId}',
    'postComments/{commentId}',
    'userFollows/{followId}',
    'communityGroups/{groupId}',
    'groupMembers/{membershipId}',
    'groupPosts/{postId}',
    'conversations/{conversationId}',
    'messages/{messageId}',
    'contentReports/{reportId}',
    'userBlocks/{blockId}',
    'communityNotifications/{notificationId}',
  ];
  for (const collectionMatch of requiredPaths) {
    assert.equal(
      rulesText.includes(collectionMatch),
      true,
      `Missing Firestore rule for ${collectionMatch}`
    );
  }

  assert.equal(rulesText.includes('hasNoSensitiveContactFields'), true);
  assert.equal(rulesText.includes('followerUid != request.resource.data.followingUid'), true);
  assert.equal(rulesText.includes('request.auth.uid in resource.data.participantUids'), true);
  assert.equal(rulesText.includes('allow read: if false;'), true);
  assert.equal(rulesText.includes('allow read, write: if true'), false);
});
