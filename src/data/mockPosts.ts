import { CommunityPost } from '@/types';

export const MOCK_POSTS: CommunityPost[] = [
  {
    id: 'post-1',
    authorName: 'Maya Lin',
    petName: 'Milo',
    petBreed: 'Corgi',
    petType: 'Dog',
    category: 'Playdates',
    timeAgo: '2h ago',
    content:
      'Anyone heading to Sunmeadow Park around 5 PM today? Milo is bringing his favorite tennis ball launcher and would love a gentle playmate!',
    photoLabel: 'Afternoon fetch session at the park',
    photoAccentIndex: 0,
    likes: 24,
    likedByMe: false,
    commentCount: 6,
    comments: [
      {
        id: 'c-1',
        author: 'Daniel K.',
        text: 'Bruno and I might swing by around 5:15!',
        timeAgo: '1h ago',
      },
      {
        id: 'c-2',
        author: 'Priya S.',
        text: 'See you by the shaded water station!',
        timeAgo: '42m ago',
      },
    ],
  },
  {
    id: 'post-2',
    authorName: 'Daniel Carter',
    petName: 'Bruno',
    petBreed: 'Golden Retriever',
    petType: 'Dog',
    category: 'Moments',
    timeAgo: '5h ago',
    content:
      'Post-grooming fluff level is at 100%. Bruno sat patiently through his entire nail trim and earned an extra salmon treat.',
    photoLabel: 'Freshly brushed golden coat',
    photoAccentIndex: 1,
    likes: 41,
    likedByMe: true,
    commentCount: 9,
    comments: [
      {
        id: 'c-3',
        author: 'Elena R.',
        text: 'Such a good boy! Happy Tails always does a great job.',
        timeAgo: '3h ago',
      },
    ],
  },
  {
    id: 'post-3',
    authorName: 'Dr. Hannah Ortiz',
    petName: 'Pepper',
    petBreed: 'Tabby Cat',
    petType: 'Cat',
    category: 'Health Tips',
    timeAgo: '1d ago',
    content:
      'Quick winter hydration tip: adding a tablespoon of warm water to wet food or placing a second water bowl away from the food dish boosts daily intake.',
    photoLabel: 'Hydration & wellness checklist',
    photoAccentIndex: 2,
    likes: 53,
    likedByMe: false,
    commentCount: 11,
    comments: [
      {
        id: 'c-4',
        author: 'Samira N.',
        text: 'Moving the water bowl worked wonders for Luna!',
        timeAgo: '18h ago',
      },
    ],
  },
  {
    id: 'post-4',
    authorName: 'Oakwood Foster Network',
    petName: 'Daisy',
    petBreed: 'Beagle Mix • 1 yr',
    petType: 'Dog',
    category: 'Adoption',
    timeAgo: '2d ago',
    content:
      'Meet Daisy! Friendly, house-trained, and great on a leash. Looking for a loving foster or forever home through our verified community foster program (sample).',
    photoLabel: 'Daisy — Verified Foster Highlight (Sample)',
    photoAccentIndex: 3,
    likes: 67,
    likedByMe: false,
    commentCount: 14,
    comments: [
      {
        id: 'c-5',
        author: 'Lucas M.',
        text: 'Sharing this with my neighbor who has been looking to foster!',
        timeAgo: '1d ago',
      },
    ],
  },
];
