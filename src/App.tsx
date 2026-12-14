import type { CSSProperties, TouchEvent } from 'react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  ArrowUpRight,
  ArrowLeft,
  PlusSquare,
  Pin,
  Plus,
  Compass,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  LogOut,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  UserRound,
  Phone,
  Reply,
  Video,
  Palette,
  MoreVertical,
  Copy,
  X,
  Heart,
  MessageSquare,
  UserPlus,
  UsersRound,
  AtSign,
  CheckCheck,
  CalendarDays,
  ChartNoAxesColumn,
  Radio,
  Film,
  FileText,
  Menu,
  SquarePen,
  MapPin,
  Grid2X2,
  Repeat2,
  Image as ImageIcon,
  BadgeCheck,
  Flag,
  RefreshCw,
  Music2,
} from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { startPresence, setPresenceVisibility, watchPresence, type ContactPresence } from './lib/pulse-presence';
import {
  publishUserProfile,
  uploadProfilePhoto,
  uploadProfileCover,
  removeProfileCover,
  watchMemberPosts,
  watchMemberReposts,
  watchPrivacyPreferences,
  watchNotificationPreferences,
  updatePrivacyPreferences,
  updateNotificationPreferences,
  DEFAULT_PRIVACY_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  setDiscoverability,
  watchFollowing,
  watchFollowers,
  watchNotifications,
  fetchOlderNotifications,
  watchUnreadNotificationCount,
  markNotificationRead,
  watchPulseNote,
  savePulseNote,
  deletePulseNote,
  fetchViewedStoryIds,
  markStoryViewed,
  markAllNotificationsRead,
  followMember,
  unfollowMember,
  blockMember,
  unblockMember,
  watchBlockedMembers,
  updateOwnProfile,
  sendTextMessage,
  uploadConversationAttachment,
  publishPost,
  publishImageGallery,
  publishLivePost,
  publishYouTubeLivePost,
  endLivePost,
  findPublicProfileByUsername,
  publishInteractivePost,
  loadCreateDraft,
  saveCreateDraft,
  deleteCreateDraft,
  scheduleTextPost,
  cancelScheduledPost,
  watchScheduledPosts,
  type PulseScheduledPost,
  watchExplorePosts,
  fetchLatestExplorePosts,
  fetchPostById,
  startDirectConversation,
  watchConversations,
  fetchDiscoverablePeoplePage,
  watchMyOrganizations,
  watchPlatformAdminStatus,
  fetchOrganizationById,
  watchMessages,
  watchLatestMessage,
  watchConversationPreferences,
  setConversationPinned,
  setConversationAppearance,
  uploadConversationWallpaper,
  removeConversationWallpaper,
  markConversationRead,
  watchConversationReadReceipts,
  watchMessageReactions,
  setMessageReaction,
  setConversationPinnedMessage,
  watchOwnProfile,
  watchProfile,
  type PublicProfile,
  type PulsePrivacyPreferences,
  type PulseNotificationPreferences,
  type PulseConversation,
  type PulseMessage,
  type PulsePost,
  type PulseConversationPreference,
  type PulseConversationAppearance,
  type PulseReadReceipt,
  type PulseReaction,
  type PulseNotification,
  type PulseTaggedMember,
  type PulseOrganization,
  type PulseNote,
} from './lib/pulse-data';
import type { PulseMessageReply } from './lib/pulse-data';
import { createLiveInput, endLiveInput, startWhipBroadcast, stopWhipBroadcast, type PulseLiveBroadcast } from './lib/pulse-live';
import PulsePostCard from './features/social/PulsePostCard';
import PostActions from './features/social/PostActions';
import PostRichText from './features/social/PostRichText';
import PostInteractiveContent from './features/social/PostInteractiveContent';
import ShortVideoFeed from './features/social/ShortVideoFeed';
import StoriesMomentsRail from './features/social/StoriesMomentsRail';
import PostMediaLightbox from './features/social/PostMediaLightbox';
import OrganizationDirectory from './features/organizations/OrganizationDirectory';
import OrganizationWorkspace from './features/organizations/OrganizationWorkspace';
import OrganizationProfile from './features/organizations/OrganizationProfile';
import OrganizationReviewQueue from './features/organizations/OrganizationReviewQueue';
import SettingsHub from './features/settings/SettingsHub';
import VerifiedBadge, { type VerificationTier } from './features/settings/VerifiedBadge';


type Tab = 'Chats' | 'Explore' | 'Create' | 'Activity' | 'Profile';


const MESSAGE_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

const BUBBLE_COLOR_PALETTE = [
  '#2563eb', '#0ea5e9', '#0891b2', '#0d9488',
  '#16a34a', '#65a30d', '#ca8a04', '#ea580c',
  '#dc2626', '#e11d48', '#c026d3', '#9333ea',
  '#64748b', '#475569', '#334155', '#202a38',
];

function hexToHsl(hex: string) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  let saturation = 0;
  const lightness = (max + min) / 2;

  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }

  return {
    h: (h + 360) % 360,
    s: saturation * 100,
    l: lightness * 100,
  };
}

function hslToHex(h: number, s: number, l: number) {
  const saturation = s / 100;
  const lightness = l / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lightness - chroma / 2;
  const [r, g, b] = h < 60 ? [chroma, x, 0]
    : h < 120 ? [x, chroma, 0]
    : h < 180 ? [0, chroma, x]
    : h < 240 ? [0, x, chroma]
    : h < 300 ? [x, 0, chroma]
    : [chroma, 0, x];

  return `#${[r, g, b].map(
    channel => Math.round((channel + m) * 255).toString(16).padStart(2, '0')
  ).join('')}`;
}


function isVideoUpload(file: File | null): boolean {
  return Boolean(file && (
    file.type.toLowerCase().startsWith('video/')
    || /\.(mp4|m4v|mov|webm)$/i.test(file.name)
  ));
}

function isImageUpload(file: File | null): boolean {
  return Boolean(file && (
    file.type.toLowerCase().startsWith('image/')
    || /\.(jpe?g|png|webp|gif)$/i.test(file.name)
  ));
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0] || '')
    .join('')
    .toUpperCase() || 'P';
}

function formatProfileCount(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(value);
}

function Avatar({
  name,
  photoURL,
  small = false,
}: {
  name: string;
  photoURL?: string | null;
  small?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [photoURL]);

  return (
    <div className={`pulse-avatar ${small ? 'small' : ''}`}>
      {photoURL && !imageFailed
        ? <img src={photoURL} alt="" onError={() => setImageFailed(true)} />
        : <span>{initials(name)}</span>}
    </div>
  );
}

function timestampMillis(value: unknown): number {
  if (!value || typeof value !== 'object') return 0;
  const timestamp = value as { toMillis?: () => number; toDate?: () => Date };
  if (typeof timestamp.toMillis === 'function') return timestamp.toMillis();
  if (typeof timestamp.toDate === 'function') return timestamp.toDate().getTime();
  return 0;
}

function timestampLabel(value: unknown): string {
  if (!value || typeof value !== 'object') return '';

  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp.toDate !== 'function') return '';

  return timestamp.toDate().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function messageDateSeparatorLabel(value: unknown): string {
  if (!value || typeof value !== 'object') return '';

  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp.toDate !== 'function') return '';

  const date = timestamp.toDate();
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const todayKey = Date.UTC(
    now.getFullYear(), now.getMonth(), now.getDate()
  );
  const messageKey = Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()
  );
  const daysAgo = Math.round((todayKey - messageKey) / 86400000);

  if (daysAgo === 0) return 'TODAY';
  if (daysAgo === 1) return 'YESTERDAY';

  if (daysAgo >= 2 && daysAgo <= 6) {
    return date.toLocaleDateString([], { weekday: 'long' }).toUpperCase();
  }

  const month = date.toLocaleDateString([], { month: 'long' }).toUpperCase();
  const label = `${date.getDate()} ${month}`;

  return date.getFullYear() === now.getFullYear()
    ? label
    : `${label} ${date.getFullYear()}`;
}

function inboxDateLabel(value: unknown): string {
  if (!value || typeof value !== 'object') return '';

  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp.toDate !== 'function') return '';

  const date = timestamp.toDate();
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();

  const todayKey = Date.UTC(
    now.getFullYear(), now.getMonth(), now.getDate()
  );
  const messageKey = Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()
  );

  const daysAgo = Math.round(
    (todayKey - messageKey) / 86400000
  );

  if (daysAgo <= 0) {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  if (daysAgo === 1) return 'Yesterday';

  if (daysAgo <= 6) {
    return date.toLocaleDateString([], { weekday: 'long' });
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
}

function formatPresenceLastSeen(timestamp: number | null, now: number): string {
  if (!timestamp) return 'Last seen unavailable';

  const elapsed = Math.max(0, now - timestamp);
  const minutes = Math.floor(elapsed / 60000);

  if (minutes < 1) return 'Last seen just now';
  if (minutes < 60) return `Last seen ${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last seen ${hours}h ago`;

  const date = new Date(timestamp);
  const today = new Date(now);
  const yesterday = new Date(now);
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const time = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (sameDay(date, yesterday)) return `Last seen yesterday at ${time}`;

  return `Last seen ${date.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })} at ${time}`;
}

function notificationTimeAgo(value: unknown): string {
  const milliseconds = timestampMillis(value);
  if (!milliseconds) return 'now';
  const elapsed = Math.max(0, Date.now() - milliseconds);
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(milliseconds).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function notificationTimeGroup(notification: PulseNotification, now = new Date()): 'New' | 'Today' | 'This Week' | 'Earlier' {
  if (notification.readAt == null) return 'New';
  const milliseconds = timestampMillis(notification.createdAt);
  if (!milliseconds) return 'Earlier';
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (milliseconds >= todayStart) return 'Today';
  if (milliseconds >= todayStart - 6 * 86400000) return 'This Week';
  return 'Earlier';
}


function App() {
  const [user, setUser] = useState<User | null>(auth?.currentUser ?? null);
  const [authReady, setAuthReady] = useState(Boolean(auth?.currentUser));
  const [booting, setBooting] = useState(true);

  const [activeTab, setActiveTab] = useState<Tab>('Chats');
  const [exploreFeed, setExploreFeed] = useState<'For You' | 'Following' | 'Friends'>('For You');
  const [exploreRefreshing, setExploreRefreshing] = useState(false);
  const [peopleSuggestionRefresh, setPeopleSuggestionRefresh] = useState(0);
  const [exploreSearchOpen, setExploreSearchOpen] = useState(false);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [exploreShowTop, setExploreShowTop] = useState(false);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [exploreHeaderHidden, setExploreHeaderHidden] = useState(false);
  const [selectedExplorePost, setSelectedExplorePost] = useState<PulsePost | null>(null);
  const [selectedActivityCommentId, setSelectedActivityCommentId] = useState<string | null>(null);
  const [showSelectedPostQuotes, setShowSelectedPostQuotes] = useState(false);
  const [showPostOptions, setShowPostOptions] = useState(false);
  const [viewingPostImage, setViewingPostImage] = useState<{ url: string; caption: string; items: Array<{ url: string; path: string; type: string }>; index: number } | null>(null);
  const exploreTouchStartY = useRef<number | null>(null);
  const exploreTouchStartX = useRef<number | null>(null);
  const profileTouchStart = useRef<{ x: number; y: number } | null>(null);
  const [exploreType, setExploreType] = useState<'All' | 'Posts' | 'Photos' | 'Videos'>('All');
  const [activitySection, setActivitySection] = useState<'Notifications' | 'Discover'>('Notifications');
  const [discoverKind, setDiscoverKind] = useState<'People' | 'Organizations'>('People');
  const [discoverSearch, setDiscoverSearch] = useState('');
  const [myOrganizations, setMyOrganizations] = useState<PulseOrganization[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [organizationReviewOpen, setOrganizationReviewOpen] = useState(false);
  const [selectedOrganization, setSelectedOrganization] = useState<PulseOrganization | null>(null);
  const [organizationWorkspaceOpen, setOrganizationWorkspaceOpen] = useState(false);
  const [selectedPublisherOrganization, setSelectedPublisherOrganization] = useState<PulseOrganization | null>(null);
  const [discoverShowAll, setDiscoverShowAll] = useState(false);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission | 'unsupported'>(() =>
      typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
    );
  const [notificationReminderDismissed, setNotificationReminderDismissed] = useState(false);

  useEffect(() => {
    if (!showPostOptions) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowPostOptions(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [showPostOptions]);

  useEffect(() => {
    if (activeTab === 'Activity') {
      setNotificationReminderDismissed(false);
    }
  }, [activeTab]);

  // Switching Activity sections should always reveal the section from its top.
  // The Activity page shares one scroll container, so preserve no stale offset
  // from Discover when returning to Notifications (or vice versa).
  useEffect(() => {
    if (activeTab !== 'Activity') return;
    const content = document.querySelector<HTMLElement>('.pulse-content-activity');
    content?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, activitySection]);

  useEffect(() => {
    let cancelled = false;
    let permissionStatus: PermissionStatus | null = null;

    const syncNotificationPermission = () => {
      setNotificationPermission(
        typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
      );
    };

    syncNotificationPermission();
    window.addEventListener('focus', syncNotificationPermission);
    document.addEventListener('visibilitychange', syncNotificationPermission);

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then(status => {
          if (cancelled) return;
          permissionStatus = status;
          permissionStatus.addEventListener('change', syncNotificationPermission);
          syncNotificationPermission();
        })
        .catch(() => {
          // Focus and visibility events remain as the cross-browser fallback.
        });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncNotificationPermission);
      document.removeEventListener('visibilitychange', syncNotificationPermission);
      permissionStatus?.removeEventListener('change', syncNotificationPermission);
    };
  }, []);
  const [notificationFilter, setNotificationFilter] = useState<'All' | 'Unread' | 'Likes' | 'Comments' | 'Replies' | 'Comment likes' | 'Reposts' | 'Follows' | 'Mentions'>('All');
  const [notifications, setNotifications] = useState<PulseNotification[]>([]);
  const [olderNotifications, setOlderNotifications] = useState<PulseNotification[]>([]);
  const [hasMoreNotifications, setHasMoreNotifications] = useState(false);
  const [loadingOlderNotifications, setLoadingOlderNotifications] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [people, setPeople] = useState<PublicProfile[]>([]);
  const [discoverCursorId, setDiscoverCursorId] = useState<string | null>(null);
  const [hasMoreDiscoverPeople, setHasMoreDiscoverPeople] = useState(false);
  const [loadingDiscoverPeople, setLoadingDiscoverPeople] = useState(false);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [followerUids, setFollowerUids] = useState<string[]>([]);
  const [onlineMutualUids, setOnlineMutualUids] = useState<string[]>([]);
  const [wavedUids, setWavedUids] = useState<string[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [relationshipProfiles, setRelationshipProfiles] = useState<Record<string, PublicProfile>>({});
  const [relationshipView, setRelationshipView] = useState<'followers' | 'following' | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profilePhotoBusy, setProfilePhotoBusy] = useState(false);
  const [profilePhotoProgress, setProfilePhotoProgress] = useState(0);
  const [profileCoverBusy, setProfileCoverBusy] = useState(false);
  const [profileCoverProgress, setProfileCoverProgress] = useState(0);
  const [viewedFollowingUids, setViewedFollowingUids] = useState<string[]>([]);
  const [viewedFollowerUids, setViewedFollowerUids] = useState<string[]>([]);
  const [profileTimelinePosts, setProfileTimelinePosts] = useState<PulsePost[]>([]);
  const [profileRepostPosts, setProfileRepostPosts] = useState<PulsePost[]>([]);
  const [privacyPreferences, setPrivacyPreferences] = useState<PulsePrivacyPreferences>(DEFAULT_PRIVACY_PREFERENCES);
  const [notificationPreferences, setNotificationPreferences] = useState<PulseNotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [profileContentTab, setProfileContentTab] = useState<'Posts' | 'Reposts' | 'Media'>('Posts');
  const [profileMediaFilter, setProfileMediaFilter] = useState<'All' | 'Photos' | 'Videos'>('All');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [conversationProfiles, setConversationProfiles] = useState<Record<string, PublicProfile>>({});
  const [conversations, setConversations] = useState<PulseConversation[]>([]);
  const [latestMessages, setLatestMessages] = useState<Record<string, PulseMessage | null>>({});
  const [conversationPreferences, setConversationPreferences] = useState<Record<string, PulseConversationPreference>>({});
  const [messages, setMessages] = useState<PulseMessage[]>([]);
  const [readReceipts, setReadReceipts] = useState<Record<string, PulseReadReceipt>>({});
  const [messageReactions, setMessageReactions] = useState<Record<string, PulseReaction[]>>({});
  const messageIds = useMemo(
    () => messages.map(message => message.id).join('|'),
    [messages],
  );
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<PulseMessage | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressMessageClickRef = useRef(false);
  const quoteHighlightTimerRef = useRef<number | null>(null);
  const [contactPresence, setContactPresence] = useState<ContactPresence>({
    online: false,
    available: false,
    lastSeen: null,
  });
  const [presenceNow, setPresenceNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setPresenceNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeTab !== 'Explore') { setExploreHeaderHidden(false); return; }
    const content = document.querySelector('.pulse-content-explore');
    if (!content) return;
    const isMobile = () => window.matchMedia('(max-width: 760px)').matches;
    const syncViewport = () => {
      if (!isMobile()) setExploreHeaderHidden(false);
    };
    syncViewport();
    let previousTop = content.scrollTop;
    const onScroll = () => {
      const nextTop = content.scrollTop;
      const delta = nextTop - previousTop;
      setExploreShowTop(nextTop > 420);
      if (!isMobile()) setExploreHeaderHidden(false);
      else if (nextTop < 72 || delta < -5) setExploreHeaderHidden(false);
      else if (delta > 5) setExploreHeaderHidden(true);
      previousTop = nextTop;
    };
    content.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', syncViewport);
    return () => {
      content.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', syncViewport);
    };
  }, [activeTab]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const conversationHistoryRef = useRef<string | null>(null);
  const handlingPopStateRef = useRef(false);
  const backExitArmedRef = useRef(false);
  const backExitTimerRef = useRef<number | null>(null);
  const profileReturnRef = useRef<{
    activeTab: Tab;
    activitySection: 'Notifications' | 'Discover';
    discoverShowAll: boolean;
    discoverSearch: string;
    notificationFilter: 'All' | 'Unread' | 'Likes' | 'Comments' | 'Replies' | 'Comment likes' | 'Reposts' | 'Follows' | 'Mentions';
  } | null>(null);
  const profileTargetRef = useRef<PublicProfile | null>(null);
  const followBusyRef = useRef<Set<string>>(new Set());

  const [viewedProfile, setViewedProfile] = useState<PublicProfile | null>(null);
  const [messageText, setMessageText] = useState('');
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  useEffect(() => {
    setSelectedMessageId(null);
    setReplyingTo(null);
    setConversationMenuOpen(false);
  }, [selectedId]);
  const [conversationMenuOpen, setConversationMenuOpen] = useState(false);
  const [callMenuOpen, setCallMenuOpen] = useState(false);
  const conversationHeadingRef = useRef<HTMLDivElement | null>(null);
  const conversationMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    if (quoteHighlightTimerRef.current !== null) {
      window.clearTimeout(quoteHighlightTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (!conversationMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;

      if (
        !conversationHeadingRef.current?.contains(target) &&
        !conversationMenuRef.current?.contains(target)
      ) {
        setConversationMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConversationMenuOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [conversationMenuOpen]);

  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [mediaBrowserOpen, setMediaBrowserOpen] = useState(false);
  const [pinnedMessagesOpen, setPinnedMessagesOpen] = useState(false);
  const [appearanceSaving, setAppearanceSaving] = useState(false);
  const [appearanceDraft, setAppearanceDraft] = useState<PulseConversationAppearance>({
    theme: 'midnight',
    background: 'plain',
    fontSize: 'medium',
    bubbleStyle: 'rounded',
    wallpaperURL: null,
    wallpaperPath: null,
    wallpaperId: 'none',
    wallpaperMotion: 'none',
    sentBubbleColor: '#2459a6',
    receivedBubbleColor: '#202a38',
    brightness: 68,
    bubbleOpacity: 100,
  });

  const savedConversationAppearance = selectedId
    ? conversationPreferences[selectedId]?.appearance
    : undefined;

  const cleanUnsavedWallpaper = async (path?: string | null) => {
    if (!path || path === savedConversationAppearance?.wallpaperPath) return;
    try {
      await removeConversationWallpaper(path);
    } catch (cleanupError) {
      console.warn('Could not clean up an unused conversation wallpaper:', cleanupError);
    }
  };

  const discardAppearanceChanges = () => {
    const unsavedWallpaperPath = appearanceDraft.wallpaperPath;

    setAppearanceDraft({
      theme: savedConversationAppearance?.theme ?? 'midnight',
      background: savedConversationAppearance?.background ?? 'plain',
      fontSize: savedConversationAppearance?.fontSize ?? 'medium',
      bubbleStyle: savedConversationAppearance?.bubbleStyle ?? 'rounded',
      wallpaperURL: savedConversationAppearance?.wallpaperURL ?? null,
      wallpaperPath: savedConversationAppearance?.wallpaperPath ?? null,
      wallpaperId: savedConversationAppearance?.wallpaperId ?? 'none',
      wallpaperMotion: savedConversationAppearance?.wallpaperMotion ?? 'none',
      sentBubbleColor: savedConversationAppearance?.sentBubbleColor ?? '#2459a6',
      receivedBubbleColor: savedConversationAppearance?.receivedBubbleColor ?? '#202a38',
      brightness: savedConversationAppearance?.brightness ?? 68,
      bubbleOpacity: savedConversationAppearance?.bubbleOpacity ?? 100,
    });

    setAppearanceOpen(false);
    void cleanUnsavedWallpaper(unsavedWallpaperPath);
  };
  const [posts, setPosts] = useState<PulsePost[]>([]);
  const [postEngagement, setPostEngagement] = useState<Record<string, { likes: number; comments: number; reposts: number }>>({});
  const [viewingStory, setViewingStory] = useState<PulsePost | null>(null);
  const [pulseNoteEditorOpen, setPulseNoteEditorOpen] = useState(false);
  const [storyQueue, setStoryQueue] = useState<PulsePost[]>([]);
  const [storyQueueIndex, setStoryQueueIndex] = useState(0);
  const [pulseNotes, setPulseNotes] = useState<Record<string, PulseNote | null>>({});
  const [viewedStoryIds, setViewedStoryIds] = useState<string[]>([]);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentProgress, setAttachmentProgress] = useState(0);
  const [createCaption, setCreateCaption] = useState('');
  const [createFile, setCreateFile] = useState<File | null>(null);
  const [createFilePreview, setCreateFilePreview] = useState<string | null>(null);
  const [createImageFiles, setCreateImageFiles] = useState<File[]>([]);
  const [createImagePreviews, setCreateImagePreviews] = useState<string[]>([]);
  useEffect(() => {
    const urls = createImageFiles.map(file => URL.createObjectURL(file));
    setCreateImagePreviews(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [createImageFiles]);
  const [createTemporary, setCreateTemporary] = useState(false);
  const [createCardStyle, setCreateCardStyle] = useState<'default' | 'gradient-blue' | 'community-alert' | 'emerald-glow'>('default');
  const [createLocationTag, setCreateLocationTag] = useState('');
  const [createTagQuery, setCreateTagQuery] = useState('');
  const [createTaggedMembers, setCreateTaggedMembers] = useState<PulseTaggedMember[]>([]);
  const [createTagBusy, setCreateTagBusy] = useState(false);
  const [liveTitle, setLiveTitle] = useState('');
  const [liveYouTubeUrl, setLiveYouTubeUrl] = useState('');
  const liveProvider = 'youtube' as const;
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [livePreviewReady, setLivePreviewReady] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [livePostId, setLivePostId] = useState<string | null>(null);
  const livePreviewRef = useRef<HTMLVideoElement | null>(null);
  const liveBroadcastRef = useRef<PulseLiveBroadcast | null>(null);
  const liveLocalStreamRef = useRef<MediaStream | null>(null);
  const liveInputUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!createFile) {
      setCreateFilePreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(createFile);
    setCreateFilePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [createFile]);
  const [createMode, setCreateMode] = useState<'post' | 'story' | 'video' | 'poll' | 'event' | 'live'>('post');
  const [pollOptions, setPollOptions] = useState(['', '', '', '']);
  const [pollDurationHours, setPollDurationHours] = useState(24);
  const [eventDate, setEventDate] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [createDraftOwnerUid, setCreateDraftOwnerUid] = useState<string | null>(null);
  const [createScheduleEnabled, setCreateScheduleEnabled] = useState(false);
  const [createScheduleAt, setCreateScheduleAt] = useState('');
  const [scheduledPosts, setScheduledPosts] = useState<PulseScheduledPost[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState(0);
  useEffect(() => () => {
    const broadcast = liveBroadcastRef.current;
    if (broadcast) void stopWhipBroadcast(broadcast);
    liveLocalStreamRef.current?.getTracks().forEach(track => track.stop());
    const inputUid = liveInputUidRef.current;
    if (inputUid) void endLiveInput(inputUid);
  }, []);

  useEffect(() => {
    if (activeTab !== 'Create') {
      if (liveActive && liveProvider === 'cloudflare') void stopLiveBroadcast();
      else if (!liveActive) stopLivePreview();
    }
  }, [activeTab, liveActive, liveProvider]);

  useEffect(() => {
    const sharedPostId = new URLSearchParams(window.location.search).get('post');
    if (!sharedPostId) return;
    setActiveTab('Explore');
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('pulse-post-' + sharedPostId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [posts.length]);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;
    setCreateDraftOwnerUid(null);
    void (async () => {
      let ready = false;
      try {
        const cloudDraft = await loadCreateDraft(user.uid);
        if (cancelled) return;
        let draft = cloudDraft;
        if (!draft) {
          // One-time migration from the former device-only draft.
          const local = window.localStorage.getItem('pulse-create-draft-' + user.uid);
          if (local) {
            try {
              const parsed = JSON.parse(local) as Partial<Parameters<typeof saveCreateDraft>[1]>;
              await saveCreateDraft(user.uid, parsed);
              draft = await loadCreateDraft(user.uid);
              window.localStorage.removeItem('pulse-create-draft-' + user.uid);
            } catch { /* Invalid legacy data is ignored; the cloud draft remains authoritative. */ }
          }
        }
        if (cancelled) return;
        ready = true;
        if (draft) {
          setCreateCaption(draft.caption);
          setCreateMode(draft.mode);
          setCreateTemporary(draft.temporary);
          setPollOptions(draft.pollOptions);
          setPollDurationHours(draft.pollDurationHours);
          setEventDate(draft.eventDate);
          setEventLocation(draft.eventLocation);
          setCreateCardStyle(draft.cardStyle);
          setCreateLocationTag(draft.locationTag);
          setCreateTaggedMembers(draft.taggedMembers || []);
        }
      } catch (error) {
        if (!cancelled) setPublishError(error instanceof Error ? error.message : 'Your cloud draft could not be loaded.');
      } finally {
        if (!cancelled && ready) setCreateDraftOwnerUid(user.uid);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) { setScheduledPosts([]); return; }
    return watchScheduledPosts(user.uid, setScheduledPosts, error => {
      setPublishError(error.message || 'Scheduled posts could not be loaded.');
    });
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || createDraftOwnerUid !== user.uid) return;
    const timer = window.setTimeout(() => {
      void saveCreateDraft(user.uid, {
        caption: createCaption, mode: createMode, temporary: createTemporary,
        pollOptions, pollDurationHours, eventDate, eventLocation,
        cardStyle: createCardStyle, locationTag: createLocationTag, taggedMembers: createTaggedMembers,
      }).catch(error => setPublishError(error instanceof Error ? error.message : 'Your cloud draft could not be saved.'));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [user?.uid, createDraftOwnerUid, createCaption, createMode, createTemporary, pollOptions, pollDurationHours, eventDate, eventLocation, createCardStyle, createLocationTag, createTaggedMembers]);

  useEffect(() => {
    if (appearanceOpen) return;

    const saved = selectedId
      ? conversationPreferences[selectedId]?.appearance
      : undefined;

    setAppearanceDraft({
      theme: saved?.theme ?? 'midnight',
      background: saved?.background ?? 'plain',
      fontSize: saved?.fontSize ?? 'medium',
      bubbleStyle: saved?.bubbleStyle ?? 'rounded',
      wallpaperURL: saved?.wallpaperURL ?? null,
      wallpaperPath: saved?.wallpaperPath ?? null,
      wallpaperId: saved?.wallpaperId ?? 'none',
      wallpaperMotion: saved?.wallpaperMotion ?? 'none',
      sentBubbleColor: saved?.sentBubbleColor ?? '#2459a6',
      receivedBubbleColor: saved?.receivedBubbleColor ?? '#202a38',
      brightness: saved?.brightness ?? 68,
      bubbleOpacity: saved?.bubbleOpacity ?? 100,
    });
  }, [selectedId, conversationPreferences, appearanceOpen]);

  const [conversationSearch, setConversationSearch] = useState('');
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread' | 'pinned'>('all');
  const [settingsHubOpen, setSettingsHubOpen] = useState(() => window.location.pathname.startsWith('/settings'));

  const [showNewChat, setShowNewChat] = useState(false);

  const [sending, setSending] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [error, setError] = useState('');
  // Publishing failures have their own priority so unrelated realtime listeners
  // cannot replace the diagnostic while a media post is being saved.
  const [publishError, setPublishError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    let timer: number | undefined;
    const handlePulseToast = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      if (typeof message !== 'string' || !message.trim()) return;
      setToastMessage(message);
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => setToastMessage(''), 2800);
    };
    window.addEventListener('pulse:toast', handlePulseToast);
    return () => {
      window.removeEventListener('pulse:toast', handlePulseToast);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);
  // Tag the root browser-history entry so tab navigation can unwind reliably.
  useEffect(() => {
    const currentState = window.history.state;
    if (!currentState || typeof currentState !== 'object' || !('pulseTab' in currentState)) {
      window.history.replaceState(
        { ...(currentState && typeof currentState === 'object' ? currentState : {}), pulseTab: activeTab },
        '',
        window.location.href,
      );
    }
  }, []);

  // Keep conversation navigation in browser history so Android Back,
  // browser Back and installed-PWA Back return to the previous chat state.
  useEffect(() => {
    if (handlingPopStateRef.current) {
      handlingPopStateRef.current = false;
      conversationHistoryRef.current = selectedId;
      return;
    }

    if (!selectedId) {
      const currentState = window.history.state;
      if (currentState && typeof currentState === 'object'
          && 'pulseConversationId' in currentState) {
        const nextState = { ...currentState };
        delete nextState.pulseConversationId;
        window.history.replaceState(nextState, '', window.location.href);
      }
      conversationHistoryRef.current = null;
      return;
    }

    if (conversationHistoryRef.current === selectedId) return;

    window.history.pushState(
      {
        ...(window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {}),
        pulseConversationId: selectedId,
      },
      '',
      window.location.href,
    );
    conversationHistoryRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    function handleBrowserBack(event: PopStateEvent) {
      const previousState =
        event.state && typeof event.state === 'object' ? event.state : {};
      const restoreBackEntry = () => {
        const restoredState: Record<string, unknown> = {
          ...previousState,
          pulseTab: activeTab,
          pulseBackGuard: true,
        };
        if (selectedId) restoredState.pulseConversationId = selectedId;
        window.history.pushState(restoredState, '', window.location.href);
      };

      // Dismiss the topmost transient surface before changing screens.
      // Re-arm the current entry so a second Back continues within PULSE.
      if (selectedId && appearanceOpen) {
        const previousState =
          event.state && typeof event.state === 'object' ? event.state : {};

        window.history.pushState(
          { ...previousState, pulseConversationId: selectedId },
          '',
          window.location.href,
        );

        discardAppearanceChanges();
        return;
      }

      if (pulseNoteEditorOpen) {
        setPulseNoteEditorOpen(false);
        restoreBackEntry();
        return;
      }
      if (viewingPostImage) {
        setViewingPostImage(null);
        restoreBackEntry();
        return;
      }
      if (showPostOptions) {
        setShowPostOptions(false);
        restoreBackEntry();
        return;
      }
      if (showSelectedPostQuotes) {
        setShowSelectedPostQuotes(false);
        restoreBackEntry();
        return;
      }
      if (selectedExplorePost) {
        setSelectedExplorePost(null);
        setSelectedActivityCommentId(null);
        restoreBackEntry();
        return;
      }
      if (exploreSearchOpen) {
        setExploreSearchOpen(false);
        restoreBackEntry();
        return;
      }
      if (callMenuOpen) {
        setCallMenuOpen(false);
        restoreBackEntry();
        return;
      }
      if (conversationMenuOpen) {
        setConversationMenuOpen(false);
        restoreBackEntry();
        return;
      }
      if (messageSearchOpen) {
        setMessageSearchOpen(false);
        restoreBackEntry();
        return;
      }
      if (mediaBrowserOpen) {
        setMediaBrowserOpen(false);
        restoreBackEntry();
        return;
      }
      if (pinnedMessagesOpen) {
        setPinnedMessagesOpen(false);
        restoreBackEntry();
        return;
      }
      if (selectedMessageId) {
        setSelectedMessageId(null);
        setReplyingTo(null);
        restoreBackEntry();
        return;
      }
      if (viewingStory) {
        setViewingStory(null);
        restoreBackEntry();
        return;
      }
      if (organizationReviewOpen) {
        setOrganizationReviewOpen(false);
        restoreBackEntry();
        return;
      }
      if (organizationWorkspaceOpen) {
        setOrganizationWorkspaceOpen(false);
        restoreBackEntry();
        return;
      }
      if (relationshipView) {
        setRelationshipView(null);
        restoreBackEntry();
        return;
      }
      if (editingProfile) {
        setEditingProfile(false);
        restoreBackEntry();
        return;
      }
      if (accountMenuOpen || showNewChat || settingsHubOpen) {
        if (accountMenuOpen) setAccountMenuOpen(false);
        if (showNewChat) setShowNewChat(false);
        if (settingsHubOpen) setSettingsHubOpen(false);
        restoreBackEntry();
        return;
      }

      // A contact profile opened from a conversation is the top navigation layer.
      if (selectedId && activeTab === 'Profile' && viewedProfile) {
        setViewedProfile(null);
        setActiveTab('Chats');
        return;
      }

      if (selectedId) {
        const previousId =
          event.state && typeof event.state === 'object'
            ? event.state.pulseConversationId
            : null;

        handlingPopStateRef.current = true;

        if (typeof previousId === 'string' && previousId.length > 0) {
          conversationHistoryRef.current = previousId;
          setSelectedId(previousId);
        } else {
          conversationHistoryRef.current = null;
          setSelectedId(null);
        }

        setActiveTab('Chats');
        return;
      }

      const nextHistoryState =
        event.state && typeof event.state === 'object' ? event.state : {};

      // Browser Forward restores a member profile.
      if (!selectedId && nextHistoryState.pulseProfile
          && profileTargetRef.current && profileReturnRef.current) {
        setViewedProfile(profileTargetRef.current);
        setRelationshipView(null);
        setEditingProfile(false);
        setActiveTab('Profile');
        return;
      }

      // Browser Forward restores the full Discover directory.
      if (!selectedId && nextHistoryState.pulseDiscoverDirectory
          && activeTab === 'Activity' && activitySection === 'Discover') {
        setDiscoverShowAll(true);
        return;
      }

      // Back from a member profile restores its originating tab and filters.
      if (!selectedId && activeTab === 'Profile' && viewedProfile
          && profileReturnRef.current) {
        const origin = profileReturnRef.current;
        setViewedProfile(null);
        setRelationshipView(null);
        setEditingProfile(false);
        setActiveTab(origin.activeTab);
        setActivitySection(origin.activitySection);
        setDiscoverShowAll(origin.discoverShowAll);
        setDiscoverSearch(origin.discoverSearch);
        setNotificationFilter(origin.notificationFilter);
        return;
      }

      // Back from the directory returns to Discover home.
      if (!selectedId && activeTab === 'Activity'
          && activitySection === 'Discover' && discoverShowAll) {
        setDiscoverShowAll(false);
        return;
      }

      // Restore the previous bottom-navigation destination recorded by
      // navigateMainTab. Nested profile/chat routes above take precedence.
      const previousTab = nextHistoryState.pulseTab;
      if (previousTab && ['Chats', 'Explore', 'Create', 'Activity', 'Profile'].includes(previousTab)
          && previousTab !== activeTab) {
        setActiveTab(previousTab as Tab);
        backExitArmedRef.current = false;
        return;
      }

      // At the app root, keep the first Back press inside PULSE. A second
      // press within two seconds is allowed to follow the browser's normal exit.
      if (activeTab !== 'Chats') {
        setActiveTab('Chats');
        restoreBackEntry();
        backExitArmedRef.current = false;
        return;
      }

      if (!backExitArmedRef.current) {
        backExitArmedRef.current = true;
        setToastMessage('Press back again to exit PULSE');
        if (backExitTimerRef.current !== null) {
          window.clearTimeout(backExitTimerRef.current);
        }
        backExitTimerRef.current = window.setTimeout(() => {
          backExitArmedRef.current = false;
          backExitTimerRef.current = null;
          setToastMessage(current => current === 'Press back again to exit PULSE' ? '' : current);
        }, 2000);
        restoreBackEntry();
        return;
      }

      backExitArmedRef.current = false;
      if (backExitTimerRef.current !== null) {
        window.clearTimeout(backExitTimerRef.current);
        backExitTimerRef.current = null;
      }
    }

    window.addEventListener('popstate', handleBrowserBack);
    return () => window.removeEventListener('popstate', handleBrowserBack);
  }, [
    selectedId,
    activeTab,
    viewedProfile,
    activitySection,
    discoverShowAll,
    appearanceOpen,
    accountMenuOpen,
    showNewChat,
    settingsHubOpen,
    viewingPostImage,
    showPostOptions,
    showSelectedPostQuotes,
    selectedExplorePost,
    exploreSearchOpen,
    callMenuOpen,
    conversationMenuOpen,
    messageSearchOpen,
    mediaBrowserOpen,
    pinnedMessagesOpen,
    selectedMessageId,
    viewingStory,
    pulseNoteEditorOpen,
    organizationReviewOpen,
    organizationWorkspaceOpen,
    relationshipView,
    editingProfile,
  ]);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setBooting(false);
      return;
    }

    return onAuthStateChanged(auth, nextUser => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  // Open shared member profiles from their shareable ?profile=UID link.
  useEffect(() => {
    if (!user?.uid) return;
    const sharedProfileUid = new URLSearchParams(window.location.search).get('profile');
    if (!sharedProfileUid) return;
    if (sharedProfileUid === user.uid) {
      setViewedProfile(null);
      setActiveTab('Profile');
      return;
    }
    let active = true;
    const unsubscribe = watchProfile(
      sharedProfileUid,
      value => {
        if (!active) return;
        if (value) { setViewedProfile(value); setActiveTab('Profile'); }
        else setError('This shared PULSE profile is unavailable.');
      },
      err => { if (active) setError('Could not open shared profile: ' + err.message); },
    );
    return () => { active = false; unsubscribe(); };
  }, [user?.uid]);

  // Each signed-in device maintains its own Realtime Database connection.
  useEffect(() => {
    if (!user) return;
    return startPresence(user.uid);
  }, [user?.uid]);

  // Mirror the account's existing discoverability preference into presence privacy.
  useEffect(() => {
    if (!user || !profile) return;

    setPresenceVisibility(user.uid, profile.discoverable).catch(error => {
      console.error('PULSE presence privacy update failed:', error);
    });
  }, [user?.uid, profile?.discoverable]);

  // Subscribe only to a bounded set of mutual connections; presence is shown only
  // when the other member's Realtime Database privacy setting permits it.
  useEffect(() => {
    if (!user) {
      setOnlineMutualUids([]);
      return;
    }

    const mutualUids = [...new Set(
      followingUids.filter(uid => followerUids.includes(uid)),
    )].slice(0, 12);
    setOnlineMutualUids([]);

    const unsubscribe = mutualUids.map(uid => watchPresence(
      uid,
      presence => {
        setOnlineMutualUids(current => {
          if (presence.available && presence.online) {
            return current.includes(uid) ? current : [...current, uid];
          }
          return current.filter(item => item !== uid);
        });
      },
      error => console.debug('PULSE mutual presence unavailable:', error.message),
    ));

    return () => unsubscribe.forEach(stop => stop());
  }, [user?.uid, followingUids, followerUids]);


  useEffect(() => {
    if (!user) {
      setProfile(null);
      setPeople([]);
      setDiscoverCursorId(null);
      setHasMoreDiscoverPeople(false);
      setLoadingDiscoverPeople(false);
      setFollowingUids([]);
      setFollowerUids([]);
      setBlockedUids([]);
      setMyOrganizations([]);
      setIsPlatformAdmin(false);
      setOrganizationReviewOpen(false);
      setSelectedOrganization(null);
      setOrganizationWorkspaceOpen(false);
      setSelectedPublisherOrganization(null);
      setDiscoverKind('People');
      setOnlineMutualUids([]);
      setWavedUids([]);
      setNotifications([]);
      setOlderNotifications([]);
      setHasMoreNotifications(false);
      setLoadingOlderNotifications(false);
      setUnreadNotificationCount(0);
      setRelationshipProfiles({});
      setConversationProfiles({});
      setConversations([]);
      setMessages([]);
      setBooting(false);
      return;
    }

    let active = true;
    const subscriptions: Array<() => void> = [];

    setBooting(true);
    setError('');

    publishUserProfile(user)
      .then(() => {
        if (!active) return;

        subscriptions.push(
          watchOwnProfile(
            user.uid,
            value => {
              if (active) setProfile(value);
            },
            err => {
              if (active) setError('Own profile: ' + err.message);
            },
          ),
        );

        setPeople([]);
        setDiscoverCursorId(null);
        setHasMoreDiscoverPeople(false);
        fetchDiscoverablePeoplePage(user.uid, null, 50)
          .then(page => {
            if (!active) return;
            setPeople(page.items);
            setDiscoverCursorId(page.nextCursorId);
            setHasMoreDiscoverPeople(page.hasMore);
          })
          .catch(err => {
            if (active) setError('Member directory: ' + (err instanceof Error ? err.message : 'Members could not be loaded.'));
          });

        subscriptions.push(
          watchConversations(
            user.uid,
            value => {
              if (active) setConversations(value);
            },
            err => {
              if (active) setError('Conversation inbox: ' + err.message);
            },
          ),
        );

        subscriptions.push(
          watchNotifications(
            user.uid,
            value => {
              if (active) {
                setNotifications(value);
                if (value.length === 100) setHasMoreNotifications(true);
              }
            },
            err => { if (active) setError('Notifications: ' + err.message); },
          ),
        );

        subscriptions.push(
          watchUnreadNotificationCount(
            user.uid,
            value => { if (active) setUnreadNotificationCount(value); },
            err => { if (active) setError('Unread notifications: ' + err.message); },
          ),
        );

        subscriptions.push(
          watchFollowing(
            user.uid,
            value => { if (active) setFollowingUids(value); },
            err => { if (active) setError('Following: ' + err.message); },
          ),
        );

        subscriptions.push(
          watchFollowers(
            user.uid,
            value => { if (active) setFollowerUids(value); },
            err => { if (active) setError('Followers: ' + err.message); },
          ),
        );

        subscriptions.push(
          watchBlockedMembers(
            user.uid,
            value => { if (active) setBlockedUids(value); },
            err => { if (active) setError('Blocked accounts: ' + err.message); },
          ),
        );

        subscriptions.push(
          watchMyOrganizations(
            user.uid,
            value => { if (active) setMyOrganizations(value); },
            err => {
              if (active) {
                // Background organization loading must not replace a more
                // actionable post-publishing error in the shared app banner.
                setError(current => current || ('Organizations: ' + err.message));
              }
            },
          ),
        );
        subscriptions.push(
          watchPlatformAdminStatus(
            user.uid,
            value => { if (active) setIsPlatformAdmin(value); },
            err => { if (active) setError('Platform access: ' + err.message); },
          ),
        );

        setBooting(false);
      })
      .catch(err => {
        if (!active) return;
        setError('Account setup: ' + (err instanceof Error ? err.message : 'Could not prepare your account.'));
        setBooting(false);
      });

    return () => {
      active = false;
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [user]);


  useEffect(() => {
    if (!user || conversations.length === 0) {
      setConversationProfiles({});
      return;
    }

    let active = true;

    const partnerUids = [
      ...new Set(
        conversations
          .map(conversation =>
            conversation.participants.find(uid => uid !== user.uid),
          )
          .filter((uid): uid is string => Boolean(uid)),
      ),
    ];

    const subscriptions = partnerUids.map(uid =>
      watchProfile(
        uid,
        value => {
          if (!active) return;

          setConversationProfiles(previous => {
            const next = { ...previous };

            if (value) {
              next[uid] = value;
            } else {
              delete next[uid];
            }

            return next;
          });
        },
        err => {
          if (active) setError('Conversation partner profile: ' + err.message);
        },
      ),
    );

    return () => {
      active = false;
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [conversations, user]);

  useEffect(() => {
    if (!user) {
      setConversationPreferences({});
      return;
    }

    return watchConversationPreferences(
      user.uid,
      setConversationPreferences,
      err => setError('Inbox preferences: ' + err.message),
    );
  }, [user]);

  useEffect(() => {
    if (!selectedId || !user) {
      setMessages([]);
      return;
    }

    setMessages([]);

    return watchMessages(
      selectedId,
      setMessages,
      err => setError('Conversation messages: ' + err.message),
    );
  }, [selectedId, user]);

  useEffect(() => {
    if (!selectedId || !user) {
      setReadReceipts({});
      return;
    }

    setReadReceipts({});
    return watchConversationReadReceipts(
      selectedId,
      setReadReceipts,
      err => setError('Message read receipts: ' + err.message),
    );
  }, [selectedId, user]);

  // Subscribe to reactions by stable message IDs, not message object identity.
  // This avoids rebuilding listeners when unrelated message state changes.
  useEffect(() => {
    if (!selectedId || !user || !messageIds) {
      setMessageReactions({});
      return;
    }

    const ids = messageIds.split('|');
    const activeIds = new Set(ids);

    setMessageReactions(current =>
      Object.fromEntries(
        Object.entries(current).filter(([messageId]) => activeIds.has(messageId)),
      ),
    );

    const unsubscribers = ids.map(messageId =>
      watchMessageReactions(
        selectedId,
        messageId,
        reactions => {
          setMessageReactions(current => ({
            ...current,
            [messageId]: reactions,
          }));
        },
        err => setError('Message reactions: ' + err.message),
      ),
    );

    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, [selectedId, user, messageIds]);

  const pulseNoteUids = useMemo(
    () => [...new Set([user?.uid, ...Object.keys(relationshipProfiles)])]
      .filter((uid): uid is string => typeof uid === 'string' && !blockedUids.includes(uid))
      .slice(0, 81),
    [user?.uid, relationshipProfiles, blockedUids],
  );

  useEffect(() => {
    if (!user) {
      setPulseNotes({});
      setViewedStoryIds([]);
      return;
    }
    let active = true;
    void fetchViewedStoryIds(user.uid).then(ids => {
      if (active) setViewedStoryIds(ids);
    }).catch(err => {
      if (active) setError('Story views: ' + (err instanceof Error ? err.message : 'Could not load viewed stories.'));
    });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user || pulseNoteUids.length === 0) {
      setPulseNotes({});
      return;
    }
    const activeUids = new Set(pulseNoteUids);
    setPulseNotes(current => Object.fromEntries(
      Object.entries(current).filter(([uid]) => activeUids.has(uid)),
    ));
    const subscriptions = pulseNoteUids.map(uid => watchPulseNote(
      uid,
      note => setPulseNotes(current => ({ ...current, [uid]: note })),
      err => setError('Pulse Notes: ' + err.message),
    ));
    return () => subscriptions.forEach(unsubscribe => unsubscribe());
  }, [user, pulseNoteUids]);

  const openStoryGroup = (items: PulsePost[]) => {
    if (!items.length) return;
    setStoryQueue(items);
    setStoryQueueIndex(0);
    setViewingStory(items[0]);
  };

  const closeStoryViewer = () => {
    setViewingStory(null);
    setStoryQueue([]);
    setStoryQueueIndex(0);
  };

  const moveStory = (direction: -1 | 1) => {
    const nextIndex = storyQueueIndex + direction;
    if (nextIndex < 0) return;
    if (nextIndex >= storyQueue.length) {
      closeStoryViewer();
      return;
    }
    setStoryQueueIndex(nextIndex);
    setViewingStory(storyQueue[nextIndex]);
  };

  useEffect(() => {
    if (!user || !viewingStory) return;
    setViewedStoryIds(current => current.includes(viewingStory.id) ? current : [...current, viewingStory.id]);
    void markStoryViewed(user.uid, viewingStory.id).catch(err => {
      setError('Could not save story view: ' + (err instanceof Error ? err.message : 'Please try again.'));
    });
  }, [user, viewingStory?.id]);

  useEffect(() => {
    if (!viewingStory || viewingStory.postType === 'video') return;
    const timeout = window.setTimeout(() => {
      setStoryQueueIndex(current => {
        const next = current + 1;
        if (next >= storyQueue.length) {
          setViewingStory(null);
          setStoryQueue([]);
          return 0;
        }
        setViewingStory(storyQueue[next]);
        return next;
      });
    }, 6000);
    return () => window.clearTimeout(timeout);
  }, [viewingStory?.id, viewingStory?.postType, storyQueue]);



  useEffect(() => {
    if (!user) {
      setPosts([]);
      setPostsLoaded(true);
      return;
    }
    setPostsLoaded(false);
    return watchExplorePosts(
      items => { setPosts(items); setPostsLoaded(true); },
      err => { setError('Explore posts: ' + err.message); setPostsLoaded(true); },
    );
  }, [user]);

  useEffect(() => {
    if (!user || !selectedId || messages.length === 0) return;

    const updateReadPosition = () => {
      if (document.visibilityState !== 'visible') return;

      void markConversationRead(user.uid, selectedId).catch(err => {
        setError(err instanceof Error ? err.message : 'Could not update read status.');
      });
    };

    updateReadPosition();
    document.addEventListener('visibilitychange', updateReadPosition);

    return () => {
      document.removeEventListener('visibilitychange', updateReadPosition);
    };
  }, [user, selectedId, messages[messages.length - 1]?.id]);

  // Each inbox row listens to the latest real message in its shared conversation.
  // This keeps previews and ordering synchronized without client-side writes
  // to protected conversation metadata.
  useEffect(() => {
    if (!user || conversations.length === 0) {
      setLatestMessages({});
      return;
    }

    let active = true;
    const ids = conversations.map(conversation => conversation.id);

    setLatestMessages(previous => {
      const next: Record<string, PulseMessage | null> = {};
      ids.forEach(id => {
        if (Object.prototype.hasOwnProperty.call(previous, id)) {
          next[id] = previous[id];
        }
      });
      return next;
    });

    const subscriptions = conversations.map(conversation =>
      watchLatestMessage(
        conversation.id,
        message => {
          if (!active) return;
          setLatestMessages(previous => ({
            ...previous,
            [conversation.id]: message,
          }));
        },
        err => {
          if (active) setError('Latest message preview: ' + err.message);
        },
      ),
    );

    return () => {
      active = false;
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [conversations, user]);


  useEffect(() => {
    if (!user) return;

    const ids = [...new Set([...followingUids, ...followerUids])];
    if (ids.length === 0) {
      setRelationshipProfiles({});
      return;
    }

    let active = true;
    const subscriptions = ids.map(uid =>
      watchProfile(
        uid,
        value => {
          if (!active) return;
          setRelationshipProfiles(previous => {
            const next = { ...previous };
            if (value) next[uid] = value;
            else delete next[uid];
            return next;
          });
        },
        err => { if (active) setError('Relationship profile: ' + err.message); },
      ),
    );

    return () => {
      active = false;
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [user, followingUids, followerUids]);

  useEffect(() => {
    if (!user) {
      setProfileTimelinePosts([]);
      return;
    }

    const targetUid = viewedProfile?.uid ?? user.uid;
    let active = true;

    const unsubscribe = watchMemberPosts(
      targetUid,
      items => {
        if (active) setProfileTimelinePosts(items);
      },
      error => {
        if (active) setError('Profile posts: ' + error.message);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, viewedProfile?.uid]);

  useEffect(() => {
    if (!user) {
      setProfileRepostPosts([]);
      return;
    }
    const targetUid = viewedProfile?.uid ?? user.uid;
    setProfileRepostPosts([]);
    let active = true;
    const unsubscribe = watchMemberReposts(
      targetUid,
      items => { if (active) setProfileRepostPosts(items); },
      error => { if (active) setError('Profile reposts: ' + error.message); },
    );
    return () => { active = false; unsubscribe(); };
  }, [user, viewedProfile?.uid]);

  useEffect(() => {
    if (!user) {
      setPrivacyPreferences(DEFAULT_PRIVACY_PREFERENCES);
      setNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
      return;
    }
    const unsubscribePrivacy = watchPrivacyPreferences(
      user.uid,
      setPrivacyPreferences,
      error => setError('Privacy preferences: ' + error.message),
    );
    const unsubscribeNotifications = watchNotificationPreferences(
      user.uid,
      setNotificationPreferences,
      error => setError('Notification preferences: ' + error.message),
    );
    return () => {
      unsubscribePrivacy();
      unsubscribeNotifications();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!viewedProfile || viewedProfile.uid === user?.uid) {
      setViewedFollowingUids([]);
      setViewedFollowerUids([]);
      return;
    }

    let active = true;
    const unsubscribeFollowing = watchFollowing(
      viewedProfile.uid,
      items => { if (active) setViewedFollowingUids(items); },
      error => { if (active) setError('Profile following: ' + error.message); },
    );
    const unsubscribeFollowers = watchFollowers(
      viewedProfile.uid,
      items => { if (active) setViewedFollowerUids(items); },
      error => { if (active) setError('Profile followers: ' + error.message); },
    );

    return () => {
      active = false;
      unsubscribeFollowing();
      unsubscribeFollowers();
    };
  }, [viewedProfile?.uid, user?.uid]);

  useEffect(() => {
    setProfileContentTab('Posts');
    setRelationshipView(null);
  }, [viewedProfile?.uid]);

  const peopleByUid = useMemo(
    () => new Map([
      ...people.map(person => [person.uid, person] as const),
      ...Object.values(relationshipProfiles).map(person => [person.uid, person] as const),
      ...Object.values(conversationProfiles).map(
        person => [person.uid, person] as const,
      ),
    ]),
    [people, relationshipProfiles, conversationProfiles],
  );

  const onlineMutualPeople = useMemo(
    () => onlineMutualUids
      .map(uid => peopleByUid.get(uid))
      .filter((person): person is PublicProfile => Boolean(person)),
    [onlineMutualUids, peopleByUid],
  );

  const peopleYouMayKnow = useMemo(() => {
    const alreadyFollowing = new Set(followingUids);

    return [...new Set(followerUids)]
      .filter(uid => uid !== user?.uid && !alreadyFollowing.has(uid))
      .map(uid => peopleByUid.get(uid))
      .filter(
        (person): person is PublicProfile =>
          Boolean(person && person.discoverable === true),
      );
  }, [peopleByUid, followerUids, followingUids, user?.uid]);

  const newOnPulse = useMemo(() => {
    const suggestedUids = new Set(peopleYouMayKnow.map(person => person.uid));

    const createdAtMillis = (value: unknown): number => {
      if (value instanceof Date) return value.getTime();
      if (typeof value === 'number') return value;
      if (typeof value === 'string') {
        const parsed = Date.parse(value);
        return Number.isFinite(parsed) ? parsed : 0;
      }
      if (value && typeof value === 'object') {
        const timestamp = value as {
          toMillis?: () => number;
          seconds?: number;
        };
        if (typeof timestamp.toMillis === 'function') {
          return timestamp.toMillis();
        }
        if (typeof timestamp.seconds === 'number') {
          return timestamp.seconds * 1000;
        }
      }
      return 0;
    };

    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    return people
      .filter(person =>
        !suggestedUids.has(person.uid)
        && createdAtMillis(person.createdAt) >= thirtyDaysAgo,
      )
      .slice()
      .sort((a, b) => createdAtMillis(b.createdAt) - createdAtMillis(a.createdAt));
  }, [people, peopleYouMayKnow]);

  const discoverResults = useMemo(() => {
    const term = discoverSearch.trim().toLowerCase();
    return people.filter(person =>
      !blockedUids.includes(person.uid)
      && (
        !term
        || person.displayName.toLowerCase().includes(term)
        || person.username.toLowerCase().includes(term)
        || (person.bio || '').toLowerCase().includes(term)
      ),
    );
  }, [people, discoverSearch, blockedUids]);

  const allNotifications = useMemo(() => {
    const unique = new Map<string, PulseNotification>();
    [...notifications, ...olderNotifications].forEach(item => unique.set(item.id, item));
    return [...unique.values()].sort(
      (a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt),
    );
  }, [notifications, olderNotifications]);

  const visibleNotifications = useMemo(() => {
    if (notificationFilter === 'All') return allNotifications;
    if (notificationFilter === 'Unread') {
      return allNotifications.filter(notification => notification.readAt == null);
    }

    const typesByFilter: Record<Exclude<typeof notificationFilter, 'All' | 'Unread'>, PulseNotification['type'][]> = {
      Likes: ['like'],
      Comments: ['comment'],
      Replies: ['reply'],
      'Comment likes': ['comment_like'],
      Reposts: ['repost'],
      Follows: ['follow'],
      Mentions: ['mention'],
    };

    return notifications.filter(
      notification => typesByFilter[notificationFilter].includes(notification.type),
    );
  }, [allNotifications, notificationFilter]);

  const otherUid = (conversation: PulseConversation) =>
    conversation.participants.find(uid => uid !== user?.uid) ?? '';

  const inboxConversations = useMemo(() => {
    const term = conversationSearch.trim().toLowerCase();

    return conversations
      .map(conversation => {
        const partnerUid = conversation.participants.find(uid => uid !== user?.uid) ?? '';
        const partner = peopleByUid.get(partnerUid) ?? {
          uid: partnerUid,
          displayName: 'PULSE member',
          username: partnerUid.slice(0, 10),
          photoURL: null,
          bio: '',
          discoverable: false,
        };
        const latest = latestMessages[conversation.id] ?? null;
        const preference = conversationPreferences[conversation.id];
        const latestTime = timestampMillis(latest?.createdAt);
        const lastReadTime = timestampMillis(preference?.lastReadAt);
        const unread = Boolean(
          latest &&
          latest.senderId !== user?.uid &&
          latestTime > lastReadTime
        );

        return { conversation, partner, latest, preference, unread };
      })
      .filter(item => {
        if (inboxFilter === 'unread' && !item.unread) return false;
        if (inboxFilter === 'pinned' && !item.preference?.pinned) return false;

        if (!term) return true;
        return (
          item.partner.displayName.toLowerCase().includes(term) ||
          item.partner.username.toLowerCase().includes(term) ||
          (item.latest?.text ?? '').toLowerCase().includes(term)
        );
      })
      .sort((a, b) => {
        const pinDifference =
          Number(Boolean(b.preference?.pinned)) -
          Number(Boolean(a.preference?.pinned));

        if (pinDifference !== 0) return pinDifference;

        const aTime = timestampMillis(a.latest?.createdAt) ||
          timestampMillis(a.conversation.updatedAt) ||
          timestampMillis(a.conversation.createdAt);
        const bTime = timestampMillis(b.latest?.createdAt) ||
          timestampMillis(b.conversation.updatedAt) ||
          timestampMillis(b.conversation.createdAt);

        return bTime - aTime;
      });
  }, [
    conversations,
    conversationSearch,
    conversationPreferences,
    inboxFilter,
    latestMessages,
    peopleByUid,
    user,
  ]);

  const activePosts = useMemo(
    () => posts.filter(post => {
      if (!post.expiresAt || typeof post.expiresAt !== 'object' || !('toDate' in post.expiresAt)) {
        return true;
      }
      const expiry = (post.expiresAt as { toDate: () => Date }).toDate();
      return expiry.getTime() > Date.now();
    }),
    [posts],
  );

  const storyGroups = useMemo(() => {
    const grouped = new Map<string, PulsePost[]>();
    activePosts.filter(post => Boolean(post.expiresAt)).forEach(post => {
      const items = grouped.get(post.ownerUid) || [];
      items.push(post);
      grouped.set(post.ownerUid, items);
    });
    return Array.from(grouped.entries()).map(([uid, items]) => ({
      uid,
      name: items[0]?.authorName || 'PULSE member',
      photoURL: items[0]?.authorPhotoURL || '',
      posts: [...items].sort((a, b) => {
        const time = (value: unknown) => {
          if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as {toMillis?: unknown}).toMillis === 'function') return (value as {toMillis: () => number}).toMillis();
          if (value && typeof value === 'object' && 'toDate' in value && typeof (value as {toDate?: unknown}).toDate === 'function') return (value as {toDate: () => Date}).toDate().getTime();
          return 0;
        };
        return time(a.createdAt) - time(b.createdAt);
      }),
    })).sort((a, b) => {
      const latest = (group: typeof a) => {
        const value = group.posts[group.posts.length - 1]?.createdAt;
        if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as {toMillis?: unknown}).toMillis === 'function') return (value as {toMillis: () => number}).toMillis();
        if (value && typeof value === 'object' && 'toDate' in value && typeof (value as {toDate?: unknown}).toDate === 'function') return (value as {toDate: () => Date}).toDate().getTime();
        return 0;
      };
      return latest(b) - latest(a);
    });
  }, [activePosts]);

  const chatMomentGroups = useMemo(() => {
    const connectionUids = [...new Set([
      user?.uid,
      ...followingUids,
      ...followerUids,
      ...conversations.flatMap(conversation => conversation.participants),
    ])].filter((uid): uid is string => typeof uid === 'string' && (uid === user?.uid || !blockedUids.includes(uid)));
    return connectionUids.map(uid => {
      const story = storyGroups.find(group => group.uid === uid);
      const person = uid === user?.uid ? profile : relationshipProfiles[uid] || peopleByUid.get(uid) || conversationProfiles[uid];
      return {
        uid,
        name: story?.name || person?.displayName || 'PULSE member',
        photoURL: story?.photoURL || person?.photoURL || '',
        posts: story?.posts || [],
      };
    });
  }, [user?.uid, followingUids, followerUids, conversations, blockedUids, storyGroups, profile, relationshipProfiles, peopleByUid, conversationProfiles]);

  const profilePosts = useMemo(
    () => profileTimelinePosts.filter(post => {
      if (post.ownerUid !== (viewedProfile?.uid ?? user?.uid)) return false;
      if (!post.expiresAt) return true;

      const expiryValue = post.expiresAt as {
        toDate?: () => Date;
        toMillis?: () => number;
      };

      if (typeof expiryValue.toMillis === 'function') {
        return expiryValue.toMillis() > Date.now();
      }
      if (typeof expiryValue.toDate === 'function') {
        return expiryValue.toDate().getTime() > Date.now();
      }
      return true;
    }),
    [profileTimelinePosts, viewedProfile?.uid, user?.uid],
  );

  const explorePosts = useMemo(() => {
    const mutualUids = new Set(followingUids.filter(uid => followerUids.includes(uid)));
    const chatContactUids = new Set(conversations.flatMap(conversation => conversation.participants.filter(uid => uid !== user?.uid)));
    const filteredPosts = activePosts.filter(post => {
      if (exploreFeed === 'Following' && !followingUids.includes(post.ownerUid)) return false;
      if (exploreFeed === 'Friends' && !mutualUids.has(post.ownerUid) && !chatContactUids.has(post.ownerUid)) return false;
      if (exploreType === 'Photos' && post.postType !== 'image') return false;
      if (exploreType === 'Videos' && post.postType !== 'video') return false;
      if (exploreType === 'Posts' && (post.postType === 'image' || post.postType === 'video')) return false;
      return true;
    });
    const newestFirst = [...filteredPosts].sort((a,b) => timestampMillis(b.createdAt)-timestampMillis(a.createdAt));
    if (exploreFeed === 'Following' || exploreFeed === 'Friends') return newestFirst;
    const now = Date.now();
    const ranked = filteredPosts.map(post => {
      const live = postEngagement[post.id];
      const metrics = post as PulsePost & { likesCount?: number; commentsCount?: number; repostsCount?: number };
      const likes = live?.likes ?? Number(metrics.likesCount || 0);
      const comments = live?.comments ?? Number(metrics.commentsCount || 0);
      const reposts = live?.reposts ?? Number(metrics.repostsCount || 0);
      const createdAt = timestampMillis(post.createdAt) || now;
      const ageHours = Math.max(0,(now-createdAt)/3600000);
      const score = (likes*2+comments*3+reposts*2)/Math.pow(ageHours+2,1.5) + (ageHours<2 ? (2-ageHours)*0.35 : 0);
      return {post,score,createdAt};
    }).sort((a,b)=>b.score-a.score || b.createdAt-a.createdAt);
    const interleaved: typeof ranked = [];
    const remaining = [...ranked];
    while(remaining.length){
      const previousAuthor=interleaved[interleaved.length-1]?.post.ownerUid;
      let index=remaining.findIndex(item=>item.post.ownerUid!==previousAuthor);
      if(index<0)index=0;
      interleaved.push(remaining.splice(index,1)[0]);
    }
    return interleaved.map(item=>item.post);
  },[activePosts,exploreFeed,exploreType,followingUids,followerUids,conversations,user?.uid,postEngagement]);

  const exploreDisplayPosts = useMemo(() => {
    const term = exploreSearchQuery.trim().toLowerCase().replace(/^#/, '');
    if (!term) return explorePosts;
    return explorePosts.filter(post => {
      const caption = post.caption || '';
      return [caption, post.authorName, post.authorUsername].join(' ').toLowerCase().includes(term)
        || caption.toLowerCase().includes('#' + term);
    });
  }, [explorePosts, exploreSearchQuery]);

  // Trending is derived only from real Firestore posts currently loaded.
  const exploreSearchPeople = useMemo(() => {
    const term = exploreSearchQuery.trim().toLowerCase().replace(/^@/, '').replace(/^#/, '');
    if (!term) return people.slice(0, 8);
    return people.filter(person =>
      [person.displayName, person.username].join(' ').toLowerCase().includes(term)
    ).slice(0, 8);
  }, [people, exploreSearchQuery]);

  // One shared recommendation set for desktop and mobile. Rotate deterministically
  // by day and on explicit refresh, while keeping the ranking diverse and stable
  // during a session so the suggestions do not jump around during rendering.
  const suggestedPeople = useMemo(() => {
    const now = new Date();
    const dayKey = `${now.getFullYear()}-${now.getMonth()+1}-${now.getDate()}`;
    const seedText = `${user?.uid || 'guest'}:${dayKey}:${peopleSuggestionRefresh}`;
    const hash = (value: string) => {
      let result = 2166136261;
      for (let index = 0; index < value.length; index += 1) {
        result ^= value.charCodeAt(index);
        result = Math.imul(result, 16777619);
      }
      return result >>> 0;
    };
    const chatContactUids = new Set(conversations.flatMap(item =>
      item.participants.filter(uid => uid !== user?.uid)
    ));
    const eligible = people.filter(person =>
      person.uid !== user?.uid
      && !followingUids.includes(person.uid)
      && !blockedUids.includes(person.uid)
      && !chatContactUids.has(person.uid)
    );
    return eligible.map(person => {
      const createdAt = timestampMillis(person.createdAt);
      const ageDays = createdAt ? Math.max(0, (Date.now() - createdAt) / 86400000) : 999;
      // A modest new-member boost helps new accounts get discovered; the seeded
      // rotation is deliberately stronger than follower counts to avoid popularity lock-in.
      const newMemberBoost = ageDays <= 7 ? 1.5 : ageDays <= 30 ? 0.6 : 0;
      const activitySignal = Math.min(1, Math.max(0, Number(person.postsCount || 0)) / 20) * 0.2;
      const rotation = hash(`${seedText}:${person.uid}`) / 0xffffffff;
      return { person, score: rotation + newMemberBoost + activitySignal };
    }).sort((a, b) => b.score - a.score)
      .map(item => item.person);
  }, [people, user?.uid, peopleSuggestionRefresh, followingUids, blockedUids, conversations]);

  useEffect(() => {
    const handleEngagement = (event: Event) => {
      const detail = (event as CustomEvent<{ postId: string; metric: 'likes' | 'comments' | 'reposts'; count: number }>).detail;
      if (!detail?.postId || !['likes', 'comments', 'reposts'].includes(detail.metric)) return;
      setPostEngagement(current => ({
        ...current,
        [detail.postId]: {
          likes: current[detail.postId]?.likes ?? 0,
          comments: current[detail.postId]?.comments ?? 0,
          reposts: current[detail.postId]?.reposts ?? 0,
          [detail.metric]: Math.max(0, detail.count),
        },
      }));
    };
    window.addEventListener('pulse:post-engagement', handleEngagement);
    return () => window.removeEventListener('pulse:post-engagement', handleEngagement);
  }, []);

  const exploreTrendingTopics = useMemo(() => {
    const topics = new Map<string, { posts: number; score: number }>();
    const now = Date.now();
    activePosts.forEach(post => {
      const matches = post.caption.match(/#[\p{L}\p{N}_]{2,30}/gu) ?? [];
      const uniqueTags = new Set(matches.map(tag => tag.toLowerCase()));
      const metrics = post as PulsePost & { likesCount?: number; commentsCount?: number; repostsCount?: number };
      const live = postEngagement[post.id];
      const engagement = live
        ? live.likes + live.comments * 2 + live.reposts * 3
        : Math.max(0, Number(metrics.likesCount || 0))
          + Math.max(0, Number(metrics.commentsCount || 0)) * 2
          + Math.max(0, Number(metrics.repostsCount || 0)) * 3;
      const created = post.createdAt && typeof post.createdAt === 'object' && 'toDate' in post.createdAt
        ? (post.createdAt as { toDate: () => Date }).toDate().getTime()
        : post.createdAt instanceof Date ? post.createdAt.getTime() : now;
      const ageHours = Math.max(0, (now - created) / 3600000);
      const recency = Math.exp(-ageHours / 72);
      const score = (1 + Math.log1p(engagement)) * recency;
      uniqueTags.forEach(tag => {
        const current = topics.get(tag) || { posts: 0, score: 0 };
        topics.set(tag, { posts: current.posts + 1, score: current.score + score });
      });
    });
    return [...topics.entries()]
      .sort((a, b) => b[1].score - a[1].score || b[1].posts - a[1].posts || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([tag, value]) => [tag, value.posts] as [string, number]);
  }, [activePosts, postEngagement]);

  const visibleProfilePosts = useMemo(() => {
    if (profileContentTab === 'Reposts') return profileRepostPosts;
    if (profileContentTab === 'Media') {
      return profilePosts.filter(post => {
        if (profileMediaFilter === 'Photos') return post.postType === 'image';
        if (profileMediaFilter === 'Videos') return post.postType === 'video';
        return post.postType === 'image' || post.postType === 'video';
      });
    }
    return profilePosts;
  }, [profilePosts, profileRepostPosts, profileContentTab, profileMediaFilter]);

  const isViewingOwnProfile = !viewedProfile || viewedProfile.uid === user?.uid;
  const activeProfile = isViewingOwnProfile ? profile : viewedProfile;

  const displayedFollowerUids = viewedProfile
    ? viewedFollowerUids
    : followerUids;

  const displayedFollowingUids = viewedProfile
    ? viewedFollowingUids
    : followingUids;

  const selectedConversation = conversations.find(
    conversation => conversation.id === selectedId,
  );

  const selectedPerson = selectedConversation
    ? peopleByUid.get(otherUid(selectedConversation))
    : undefined;

  const conversationMedia = messages.filter(
    item => item.type !== 'text' && Boolean(item.attachmentURL),
  );

  const conversationLinks = messages.flatMap(item => {
    const matches = item.text?.match(/https?:\/\/[^\s<>"']+/g) ?? [];
    return matches.map(url => ({
      id: `${item.id}-${url}`,
      url: url.replace(/[),.!?;:]+$/, ''),
      message: item,
    }));
  });

  const pinnedMessageIds = selectedId
    ? conversationPreferences[selectedId]?.pinnedMessageIds ?? []
    : [];

  const pinnedMessages = messages.filter(item => pinnedMessageIds.includes(item.id));
  const selectedMessage = messages.find(item => item.id === selectedMessageId) ?? null;

  const normalizedMessageSearch = messageSearchQuery.trim().toLocaleLowerCase();
  const messageSearchResults = normalizedMessageSearch
    ? [...messages].reverse().filter(item =>
        `${item.text ?? ''} ${item.attachmentName ?? ''}`
          .toLocaleLowerCase()
          .includes(normalizedMessageSearch),
      )
    : [];

  useEffect(() => {
    if (!user || !selectedPerson) {
      setContactPresence({ online: false, available: false, lastSeen: null });
      return;
    }

    return watchPresence(
      selectedPerson.uid,
      setContactPresence,
      error => console.error('PULSE contact presence:', error),
    );
  }, [user?.uid, selectedPerson?.uid]);


  async function copySelectedPostLink() {
    if (!selectedExplorePost) return;
    const url = new URL(window.location.href);
    url.searchParams.set('post', selectedExplorePost.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Post link copied.' }));
    } catch {
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Could not copy the post link on this device.' }));
    }
    setShowPostOptions(false);
  }

  async function deleteSelectedPost() {
    if (!selectedExplorePost || selectedExplorePost.ownerUid !== user?.uid || !db) return;
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    try {
      await deleteDoc(doc(db, 'posts', selectedExplorePost.id));
      setSelectedExplorePost(null);
      setShowPostOptions(false);
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Post deleted.' }));
    } catch (err) {
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: err instanceof Error ? err.message : 'Post could not be deleted.' }));
    }
  }

  async function toggleMemberBlock(person: PublicProfile) {
    if (!user) return;
    const isBlocked = blockedUids.includes(person.uid);
    if (!isBlocked && !window.confirm(`Block @${person.username}? They will not be able to send you messages on PULSE.`)) return;

    try {
      if (isBlocked) {
        await unblockMember(user.uid, person.uid);
        window.dispatchEvent(new CustomEvent('pulse:toast', { detail: `Unblocked @${person.username}.` }));
      } else {
        await blockMember(user.uid, person.uid);
        window.dispatchEvent(new CustomEvent('pulse:toast', { detail: `Blocked @${person.username}. Messaging is now restricted.` }));
        if (selectedPerson?.uid === person.uid) setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The block setting could not be updated.');
    }
  }

  async function sendWave(person: PublicProfile) {
    if (!user) return;
    if (blockedUids.includes(person.uid)) {
      setError('Unblock this member before sending a wave.');
      return;
    }
    if (wavedUids.includes(person.uid)) return;

    try {
      const conversationId = await startDirectConversation(user.uid, person.uid);
      await sendTextMessage(conversationId, user.uid, '👋');
      setWavedUids(current => current.includes(person.uid) ? current : [...current, person.uid]);
      setSelectedId(conversationId);
      setViewedProfile(null);
      setShowNewChat(false);
      setActiveTab('Chats');
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: `Waved at @${person.username}!` }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The wave could not be sent.');
    }
  }

  async function openMessage(person: PublicProfile) {
    if (!user) return;
    if (blockedUids.includes(person.uid)) {
      setError('Unblock this member before starting a conversation.');
      return;
    }

    setError('');

    try {
      const existing = conversations.find(conversation =>
        conversation.type === 'direct' &&
        conversation.participants.length === 2 &&
        conversation.participants.includes(user.uid) &&
        conversation.participants.includes(person.uid)
      );

      const id = existing
        ? existing.id
        : await startDirectConversation(user.uid, person.uid);

      setSelectedId(id);
      setViewedProfile(null);
      setShowNewChat(false);
      setActiveTab('Chats');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this conversation.');
    }
  }

  async function enableBrowserNotifications() {
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request notification permission.');
    }
  }

  async function toggleFollow(person: PublicProfile) {
    if (!user || followBusyRef.current.has(person.uid)) return;

    followBusyRef.current.add(person.uid);
    const wasFollowing = followingUids.includes(person.uid);
    setFollowingUids(current => wasFollowing
      ? current.filter(uid => uid !== person.uid)
      : [...current, person.uid]);
    setError('');
    try {
      if (wasFollowing) {
        await unfollowMember(user.uid, person.uid);
        window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'You unfollowed @' + person.username + '.' }));
      } else {
        await followMember(user.uid, person.uid);
        window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'You are now following @' + person.username + '.' }));
      }
    } catch (err) {
      setFollowingUids(current => wasFollowing
        ? [...new Set([...current, person.uid])]
        : current.filter(uid => uid !== person.uid));
      setError(err instanceof Error ? err.message : 'Follow action failed.');
    } finally {
      followBusyRef.current.delete(person.uid);
    }
  }

  function openMemberProfile(person: PublicProfile) {
    profileReturnRef.current = {
      activeTab,
      activitySection,
      discoverShowAll,
      discoverSearch,
      notificationFilter,
    };
    profileTargetRef.current = person;

    window.history.pushState(
      {
        ...(window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {}),
        pulseProfile: true,
      },
      '',
      window.location.href,
    );

    setViewedProfile(person);
    setRelationshipView(null);
    setEditingProfile(false);
    setActiveTab('Profile');
  }

  function openOrganizationWorkspace() {
    setActivitySection('Discover');
    setDiscoverKind('Organizations');
    setSelectedOrganization(null);
    setOrganizationWorkspaceOpen(true);
    setActiveTab('Activity');
  }

  async function handleOrganizationCreated(organizationId: string) {
    const organization = await fetchOrganizationById(organizationId);
    if (!organization) {
      setError('The organization was created but its profile could not be loaded.');
      return;
    }
    setMyOrganizations(current => [
      ...current.filter(item => item.id !== organization.id),
      { ...organization, membershipRole: 'owner' },
    ]);
    setSelectedOrganization({ ...organization, membershipRole: 'owner' });
    setOrganizationWorkspaceOpen(false);
  }

  async function openActivityNotification(notification: PulseNotification) {
    void markActivityRead(notification);

    if (notification.postId) {
      setActiveTab('Explore');
      const post = activePosts.find(item => item.id === notification.postId)
        ?? await fetchPostById(notification.postId).catch(() => null);
      if (!post) {
        setError('This post is no longer available.');
        return;
      }
      setSelectedActivityCommentId(
        notification.commentId
        ?? (['comment', 'reply', 'mention'].includes(notification.type) ? notification.relationshipId ?? null : null),
      );
      setSelectedExplorePost(post);
      setShowSelectedPostQuotes(false);
      return;
    }

    setSelectedActivityCommentId(null);
    const actor = peopleByUid.get(notification.actorUid);
    if (actor) openMemberProfile(actor);
  }

  async function loadMoreDiscoverPeople() {
    if (!user || !discoverCursorId || loadingDiscoverPeople) return;
    setLoadingDiscoverPeople(true);
    try {
      const page = await fetchDiscoverablePeoplePage(user.uid, discoverCursorId, 50);
      setPeople(current => {
        const unique = new Map(current.map(person => [person.uid, person] as const));
        page.items.forEach(person => unique.set(person.uid, person));
        return [...unique.values()];
      });
      setDiscoverCursorId(page.nextCursorId);
      setHasMoreDiscoverPeople(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'More members could not be loaded.');
    } finally {
      setLoadingDiscoverPeople(false);
    }
  }

  async function loadOlderActivityNotifications() {
    if (!user || loadingOlderNotifications) return;
    const cursorId = olderNotifications[olderNotifications.length - 1]?.id
      ?? notifications[notifications.length - 1]?.id;
    if (!cursorId) {
      setHasMoreNotifications(false);
      return;
    }

    setLoadingOlderNotifications(true);
    try {
      const page = await fetchOlderNotifications(user.uid, cursorId, 50);
      setOlderNotifications(current => {
        const unique = new Map(current.map(item => [item.id, item] as const));
        page.items.forEach(item => unique.set(item.id, item));
        return [...unique.values()];
      });
      setHasMoreNotifications(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Older notifications could not be loaded.');
    } finally {
      setLoadingOlderNotifications(false);
    }
  }

  async function markAllActivityRead() {
    if (!user || notificationBusy || unreadNotificationCount === 0) return;

    setNotificationBusy(true);
    setError('');

    try {
      await markAllNotificationsRead(user.uid);
      const readAt = new Date();
      setNotifications(current => current.map(item => ({ ...item, readAt })));
      setOlderNotifications(current => current.map(item => ({ ...item, readAt })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Notifications could not be marked as read.');
    } finally {
      setNotificationBusy(false);
    }
  }

  async function markActivityRead(notification: PulseNotification) {
    if (!user || notification.readAt != null) return;

    try {
      await markNotificationRead(user.uid, notification.id);
      setOlderNotifications(current => current.map(item =>
        item.id === notification.id ? { ...item, readAt: new Date() } : item,
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Notification could not be marked as read.');
    }
  }

  async function saveProfile() {
    if (!user || profileSaving) return;
    setProfileSaving(true);
    setError('');
    try {
      await updateOwnProfile(user.uid, {
        displayName: editDisplayName,
        username: editUsername,
        bio: editBio,
        location: editLocation,
      });
      setEditingProfile(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile could not be saved.');
    } finally {
      setProfileSaving(false);
    }
  }

  function createReplySnapshot(item: PulseMessage): PulseMessageReply {
    return {
      messageId: item.id,
      senderId: item.senderId,
      senderName: item.senderId === user?.uid
        ? (profile?.displayName || user?.displayName || 'You')
        : (selectedPerson?.displayName || 'Contact'),
      text: item.text || '',
      type: item.type,
      ...(item.attachmentName ? { attachmentName: item.attachmentName } : {}),
    };
  }

  function startReply(item: PulseMessage) {
    setReplyingTo(item);
    setSelectedMessageId(null);
    setConversationMenuOpen(false);
  }

  function jumpToQuotedMessage(messageId: string) {
    setSelectedMessageId(messageId);
    window.requestAnimationFrame(() => {
      document.getElementById(`pulse-message-${messageId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });

    if (quoteHighlightTimerRef.current !== null) {
      window.clearTimeout(quoteHighlightTimerRef.current);
    }
    quoteHighlightTimerRef.current = window.setTimeout(() => {
      setSelectedMessageId(current => current === messageId ? null : current);
      quoteHighlightTimerRef.current = null;
    }, 2200);
  }

  async function sendMessage() {
    if (!user || !selectedId || !messageText.trim() || sending) return;

    setSending(true);
    setError('');

    try {
      await sendTextMessage(
        selectedId,
        user.uid,
        messageText,
        replyingTo ? createReplySnapshot(replyingTo) : undefined,
      );
      setMessageText('');
      setReplyingTo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  }

  async function sendAttachment(file: File | undefined) {
    if (!user || !selectedId || !file || attachmentBusy) return;

    setAttachmentBusy(true);
    setAttachmentProgress(0);
    setError('');

    try {
      await uploadConversationAttachment(
        selectedId,
        user.uid,
        file,
        setAttachmentProgress,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Attachment could not be sent.');
    } finally {
      setAttachmentBusy(false);
      setAttachmentProgress(0);
    }
  }

  async function addCreateTag() {
    if (!user || createTagBusy) return;
    const username = createTagQuery.trim().replace(/^@/, '').toLowerCase();
    if (!username) return;
    if (createTaggedMembers.some(member => member.username === username)) {
      setCreateTagQuery('');
      return;
    }
    if (createTaggedMembers.length >= 10) {
      setPublishError('You can tag up to 10 PULSE members in one post.');
      return;
    }
    setCreateTagBusy(true);
    setPublishError('');
    try {
      const member = await findPublicProfileByUsername(username);
      if (!member || member.discoverable !== true) {
        throw new Error('That username is not available for tagging. The member must have a discoverable PULSE profile.');
      }
      if (member.uid === user.uid) throw new Error('You cannot tag your own account.');
      setCreateTaggedMembers(current => current.some(item => item.uid === member.uid)
        ? current
        : current.length >= 10 ? current : [...current, {
          uid: member.uid,
          username: member.username,
          displayName: member.displayName,
        }]);
      setCreateTagQuery('');
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : 'This member could not be added.');
    } finally {
      setCreateTagBusy(false);
    }
  }

  async function publishYouTubeLive() {
    if (!user || liveBusy || liveActive) return;
    setLiveBusy(true);
    setLiveError('');
    try {
      if (!liveTitle.trim()) throw new Error('Add a title for your live broadcast.');
      if (!liveYouTubeUrl.trim()) throw new Error('Paste your YouTube Live link.');
      const author = {
        displayName: profile?.displayName || user.displayName || 'PULSE member',
        username: profile?.username || '',
        photoURL: profile?.photoURL || user.photoURL || '',
      };
      const postId = await publishYouTubeLivePost(
        user.uid, author, liveTitle.trim() + (createCaption.trim() ? '\n\n' + createCaption.trim() : ''),
        liveYouTubeUrl, createTaggedMembers,
      );
      setLivePostId(postId);
      setLiveActive(true);
      setPublishError('');
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'PULSE could not publish this YouTube Live post.');
    } finally {
      setLiveBusy(false);
    }
  }

  async function endYouTubeLivePost() {
    if (!user || !livePostId || liveBusy) return;
    setLiveBusy(true);
    setLiveError('');
    try {
      await endLivePost(user.uid, livePostId);
      setLiveActive(false);
      setLivePostId(null);
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'The PULSE Live post could not be ended.');
    } finally {
      setLiveBusy(false);
    }
  }

  async function prepareLivePreview() {
    if (liveBusy || liveActive) return;
    setLiveBusy(true);
    setLiveError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not support secure camera and microphone access.');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
      });
      liveLocalStreamRef.current = stream;
      if (livePreviewRef.current) livePreviewRef.current.srcObject = stream;
      setLivePreviewReady(true);
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'Camera and microphone access was not available.');
    } finally {
      setLiveBusy(false);
    }
  }

  function stopLivePreview() {
    if (liveActive) return;
    liveLocalStreamRef.current?.getTracks().forEach(track => track.stop());
    liveLocalStreamRef.current = null;
    if (livePreviewRef.current) livePreviewRef.current.srcObject = null;
    setLivePreviewReady(false);
  }

  async function startLiveBroadcast() {
    if (!user || liveBusy || liveActive) return;
    setLiveBusy(true);
    setLiveError('');
    let input: Awaited<ReturnType<typeof createLiveInput>> | null = null;
    let broadcast: PulseLiveBroadcast | null = null;
    const localStream = liveLocalStreamRef.current;
    try {
      if (!localStream) throw new Error('Preview your camera and microphone before going live.');
      if (!liveTitle.trim()) throw new Error('Add a title for your live broadcast.');
      input = await createLiveInput(liveTitle.trim());
      liveInputUidRef.current = input.liveInputUid;
      broadcast = await startWhipBroadcast(input.publishUrl, localStream);
      liveBroadcastRef.current = broadcast;
      const author = {
        displayName: profile?.displayName || user.displayName || 'PULSE member',
        username: profile?.username || '',
        photoURL: profile?.photoURL || user.photoURL || '',
      };
      const postId = await publishLivePost(
        user.uid, author, createCaption.trim() || liveTitle.trim(),
        input.liveInputUid, input.embedUrl, createTaggedMembers,
      );
      setLivePostId(postId);
      setLiveActive(true);
      setPublishError('');
    } catch (error) {
      if (broadcast) await stopWhipBroadcast(broadcast).catch(() => undefined);
      else if (input) {
        localStream?.getTracks().forEach(track => track.stop());
        liveLocalStreamRef.current = null;
        setLivePreviewReady(false);
      }
      if (input) await endLiveInput(input.liveInputUid).catch(() => undefined);
      liveBroadcastRef.current = null;
      liveInputUidRef.current = null;
      if (input) {
        liveLocalStreamRef.current = null;
        setLivePreviewReady(false);
        if (livePreviewRef.current) livePreviewRef.current.srcObject = null;
      }
      setLiveError(error instanceof Error ? error.message : 'PULSE Live could not start.');
    } finally {
      setLiveBusy(false);
    }
  }

  async function stopLiveBroadcast() {
    if (liveBusy) return;
    setLiveBusy(true);
    setLiveError('');
    const broadcast = liveBroadcastRef.current;
    const inputUid = liveInputUidRef.current;
    try {
      if (broadcast) await stopWhipBroadcast(broadcast);
    } catch {
      // Deleting the Cloudflare input below still terminates the stream if WHIP cleanup fails.
    }
    try {
      if (inputUid) await endLiveInput(inputUid);
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'The provider could not close the live input.');
    }
    try {
      if (user && livePostId) await endLivePost(user.uid, livePostId);
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'The live post status could not be updated.');
    }
    liveBroadcastRef.current = null;
    liveInputUidRef.current = null;
    liveLocalStreamRef.current?.getTracks().forEach(track => track.stop());
    liveLocalStreamRef.current = null;
    if (livePreviewRef.current) livePreviewRef.current.srcObject = null;
    setLivePreviewReady(false);
    setLiveActive(false);
    setLivePostId(null);
    setLiveBusy(false);
  }

  async function publishCurrentPost() {
    if (!user || publishing) return;

    setPublishing(true);
    setPublishProgress(0);
    setPublishError('');
    setError('');

    try {
      const author = {
        displayName: profile?.displayName || user.displayName || 'PULSE member',
        username: profile?.username || '',
        photoURL: profile?.photoURL || user.photoURL || '',
      };

      if (createScheduleEnabled) {
        if (createMode !== 'post' || createFile || createImageFiles.length > 0 || createTemporary) {
          throw new Error('Scheduling currently supports standard text posts only. Remove media and temporary-post settings to schedule.');
        }
        if (!createScheduleAt) throw new Error('Choose when this post should be published.');
        await scheduleTextPost(user.uid, author, createCaption, new Date(createScheduleAt), createTaggedMembers);
        setCreateCaption('');
        setCreateScheduleEnabled(false);
        setCreateScheduleAt('');
        setCreateCardStyle('default');
        setCreateLocationTag('');
        setPublishError('');
        return;
      }

      if (createMode === 'live') {
        throw new Error('Live streaming is not enabled yet. A streaming provider must be connected before going live.');
      }

      if (createMode === 'poll' || createMode === 'event') {
        await publishInteractivePost(user.uid, author, createCaption, createMode, {
          pollOptions,
          pollDurationHours,
          eventDate,
          eventLocation,
        }, selectedPublisherOrganization ? {
          id: selectedPublisherOrganization.id,
          name: selectedPublisherOrganization.name,
          slug: selectedPublisherOrganization.slug,
          logoURL: selectedPublisherOrganization.logoURL,
        } : undefined, createTaggedMembers);
      } else {
        if (createMode === 'video' && !isVideoUpload(createFile)) {
          throw new Error('Choose a video file before publishing a video post.');
        }
        if (createMode === 'post' && createImageFiles.length > 1) {
          await publishImageGallery(
            user.uid, author, createCaption, createImageFiles,
            createTemporary, setPublishProgress,
            selectedPublisherOrganization ? {
          id: selectedPublisherOrganization.id,
          name: selectedPublisherOrganization.name,
          slug: selectedPublisherOrganization.slug,
          logoURL: selectedPublisherOrganization.logoURL,
        } : undefined,
          createTaggedMembers,
          );
        } else {
          await publishPost(
            user.uid, author, createCaption,
            createMode === 'post' && createImageFiles.length === 1 ? createImageFiles[0] : createFile,
            createMode === 'story' || createTemporary,
            setPublishProgress,
            { cardStyle: createMode === 'post' ? createCardStyle : 'default', locationTag: createMode === 'post' ? createLocationTag.trim() : '', taggedMembers: createTaggedMembers },
            selectedPublisherOrganization ? {
          id: selectedPublisherOrganization.id,
          name: selectedPublisherOrganization.name,
          slug: selectedPublisherOrganization.slug,
          logoURL: selectedPublisherOrganization.logoURL,
        } : undefined,
          );
        }
      }

      setCreateCaption('');
      setCreateFile(null);
      setCreateImageFiles([]);
      setCreateTemporary(false);
      setCreateCardStyle('default');
      setCreateLocationTag('');
      setCreateTaggedMembers([]);
      setCreateTagQuery('');
      void deleteCreateDraft(user.uid).catch(error => console.warn('[PULSE draft] Published draft cleanup failed.', error));
      setCreateScheduleEnabled(false);
      setCreateScheduleAt('');
      setCreateMode('post');
      setPollOptions(['', '', '', '']);
      setEventDate('');
      setEventLocation('');
      window.localStorage.removeItem('pulse-create-draft-' + user.uid);
      setPublishError('');
      setActiveTab('Explore');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Your post could not be published.');
    } finally {
      setPublishing(false);
      setPublishProgress(0);
    }
  }

  async function changeProfilePhoto(file: File | undefined) {
    if (!user || !file || profilePhotoBusy) return;

    setProfilePhotoBusy(true);
    setProfilePhotoProgress(0);
    setError('');

    try {
      await uploadProfilePhoto(user.uid, file, setProfilePhotoProgress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile photo upload failed.');
    } finally {
      setProfilePhotoBusy(false);
    }
  }

  async function changeProfileCover(file: File | undefined) {
    if (!user || !file || profileCoverBusy) return;

    setProfileCoverBusy(true);
    setProfileCoverProgress(0);
    setError('');

    try {
      await uploadProfileCover(user.uid, file, setProfileCoverProgress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover photo upload failed.');
    } finally {
      setProfileCoverBusy(false);
    }
  }

  async function clearProfileCover() {
    if (!user || profileCoverBusy || !profile?.coverPhotoURL) return;

    setProfileCoverBusy(true);
    setError('');

    try {
      await removeProfileCover(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover photo could not be removed.');
    } finally {
      setProfileCoverBusy(false);
    }
  }

  async function toggleDiscoverability(nextValue?: boolean) {
    if (!user || !profile || privacyBusy) return;

    setPrivacyBusy(true);
    setError('');

    try {
      await setDiscoverability(user.uid, typeof nextValue === 'boolean' ? nextValue : !profile.discoverable);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Privacy setting could not be updated.');
    } finally {
      setPrivacyBusy(false);
    }
  }

  async function handleSignOut() {
    if (!auth) return;

    try {
      await signOut(auth);
      setSelectedId(null);
      setAccountMenuOpen(false);
      setActiveTab('Chats');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign out failed.');
    }
  }

  const tabs: Array<{ label: Tab; icon: typeof MessageCircle }> = [
    { label: 'Chats', icon: MessageCircle },
    { label: 'Explore', icon: Compass },
    { label: 'Create', icon: PlusSquare },
    { label: 'Activity', icon: Bell },
    { label: 'Profile', icon: UserRound },
  ];

  function navigateMainTab(label: Tab) {
    setAccountMenuOpen(false);
    if (label !== activeTab) {
      window.history.pushState(
        {
          ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
          pulseTab: label,
        },
        '',
        window.location.href,
      );
    }
    if (label === 'Chats') {
      setSelectedId(null);
      setActiveTab('Chats');
      return;
    }
    if (label === 'Profile') {
      setViewedProfile(null);
      setRelationshipView(null);
      setEditingProfile(false);
    }
    if (label === 'Activity') {
      setActivitySection('Notifications');
      setNotificationFilter('All');
    }
    setActiveTab(label);
  }

  const displayName =
    profile?.displayName ||
    user?.displayName ||
    'PULSE member';

  if (!authReady || booting) {
    return (
      <main className="pulse-loading">
        <div className="pulse-loading-mark"><MessageCircle size={28} /></div>
        <strong>PULSE</strong>
        <span>Connecting your account and live data…</span>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="pulse-loading">
        <strong>PULSE</strong>
        <p>Your session has ended. Please sign in again.</p>
      </main>
    );
  }

  const refreshExploreFeed = async () => {
    if (exploreRefreshing) return;
    setExploreRefreshing(true);
    try {
      const freshPosts = await fetchLatestExplorePosts();
      setPosts(freshPosts);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh Explore right now.');
    } finally {
      setExploreRefreshing(false);
    }
  };

  const handleExploreTouchStart = (event: TouchEvent<HTMLElement>) => {
    const content = event.currentTarget.closest('.pulse-content-explore') as HTMLElement | null;
    const touch = event.touches[0];
    exploreTouchStartY.current = content && content.scrollTop <= 2 && event.touches.length === 1 ? touch?.clientY ?? null : null;
    exploreTouchStartX.current = touch?.clientX ?? null;
  };

  const handleExploreTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const startY = exploreTouchStartY.current;
    const startX = exploreTouchStartX.current;
    exploreTouchStartY.current = null;
    exploreTouchStartX.current = null;
    const content = event.currentTarget.closest('.pulse-content-explore') as HTMLElement | null;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const target = event.target instanceof Element ? event.target : null;
    const isInteractiveOrMedia = Boolean(target?.closest('button,a,input,textarea,video,img,[role="button"],.pulse-post-media,.pulse-post-gallery,.pulse-short-video-feed'));
    if (startX !== null && !isInteractiveOrMedia) {
      const dx = touch.clientX - startX;
      const dy = startY === null ? 0 : touch.clientY - startY;
      if (Math.abs(dx) > 76 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        const feeds = ['For You', 'Following', 'Friends'] as const;
        const current = feeds.indexOf(exploreFeed);
        const next = Math.max(0, Math.min(feeds.length - 1, current + (dx < 0 ? 1 : -1)));
        if (next !== current) setExploreFeed(feeds[next]);
        return;
      }
    }
    if (startY === null || !content || content.scrollTop > 2) return;
    if (touch.clientY - startY > 72) void refreshExploreFeed();
  };

  return (
    <div className="pulse-live-app">
      {activeTab === 'Chats' && !selectedId && (
      <header className="pulse-topbar">
        <button
          type="button"
          className="pulse-wordmark pulse-home-button"
          onClick={() => {
            setSelectedId(null);
            setActiveTab('Chats');
          }}
          aria-label="PULSE Home - open Chats"
        >
          <span className="pulse-wordmark-icon"><MessageCircle size={21} /></span>
          <strong>PULSE</strong>
        </button>

        <div className="pulse-topbar-actions">
          <div className="pulse-account-menu-wrap">
          <button
            type="button"
            className="pulse-topbar-account"
            aria-expanded={accountMenuOpen}
            aria-label="Open account menu"
            onClick={() => setAccountMenuOpen(value => !value)}
          >
            <Avatar name={displayName} photoURL={profile?.photoURL} small />
          </button>

          {accountMenuOpen && (
            <div className="pulse-account-menu">
              <div className="pulse-account-menu-heading">
                <Avatar name={displayName} photoURL={profile?.photoURL} small />
                <span>
                  <strong>{displayName}</strong>
                  <small>{profile?.username ? `@${profile.username}` : 'Your PULSE account'}</small>
                </span>
              </div>
              <button type="button" onClick={() => {
                setViewedProfile(null);
                setRelationshipView(null);
                setActiveTab('Profile');
                setAccountMenuOpen(false);
              }}>
                <UserRound size={16} /> View my profile
              </button>
              <button type="button" onClick={() => {
                setViewedProfile(null);
                setRelationshipView(null);
                setEditDisplayName(profile?.displayName ?? displayName);
                setEditUsername(profile?.username ?? '');
                setEditBio(profile?.bio ?? '');
                setEditLocation(profile?.location ?? '');
                setEditingProfile(true);
                setActiveTab('Profile');
                setAccountMenuOpen(false);
              }}>
                <SquarePen size={16} /> Edit profile
              </button>
              <button
                type="button"
                className="pulse-account-signout"
                onClick={() => {
                  setAccountMenuOpen(false);
                  void handleSignOut();
                }}
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>
          )}
          </div>
        </div>
      </header>
      )}

      <nav className="pulse-desktop-nav" aria-label="Main navigation">
        <button type="button" className="pulse-desktop-brand" onClick={() => navigateMainTab('Chats')}>
          <span className="pulse-wordmark-icon"><MessageCircle size={22} /></span>
          <strong>PULSE</strong>
        </button>
        <div className="pulse-desktop-nav-links">
          {tabs.map(({ label, icon: Icon }) => (
            <button
              type="button"
              key={label}
              className={activeTab === label ? 'active' : ''}
              onClick={() => navigateMainTab(label)}
              aria-current={activeTab === label ? 'page' : undefined}
            >
              <span className="pulse-desktop-nav-icon">
                <Icon size={22} />
                {label === 'Activity' && unreadNotificationCount > 0 && (
                  <span className="pulse-desktop-nav-badge">{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>
                )}
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="pulse-desktop-account">
          <Avatar name={displayName} photoURL={profile?.photoURL} small />
          <span><strong>{displayName}</strong><small>{profile?.username ? `@${profile.username}` : 'PULSE member'}</small></span>
          <button type="button" onClick={() => void handleSignOut()} aria-label="Sign out of PULSE"><LogOut size={17} /></button>
        </div>
      </nav>

      <main className={`pulse-content ${activeTab === 'Chats' ? 'pulse-content-chats' : ''} ${activeTab === 'Chats' && selectedId ? 'pulse-conversation-active' : ''} ${activeTab === 'Activity' ? 'pulse-content-activity' : '' } ${activeTab === 'Explore' ? 'pulse-content-explore' : ''}`}>

        {(publishError || error) && (
          <div className="pulse-error" role="alert">
            <span>{publishError || error}</span>
            <button onClick={() => { setPublishError(''); setError(''); }} aria-label="Dismiss error">×</button>
          </div>
        )}
        {toastMessage && <div className="pulse-global-toast" role="status" aria-live="polite">{toastMessage}</div>}

        {activeTab === 'Chats' && (
          <section className={`pulse-chat-layout ${selectedId ? 'conversation-open' : ''}`}>
              <div className={`pulse-inbox ${selectedId ? "pulse-inbox-hidden" : ""}`}>
              <div className="pulse-page-heading pulse-people-heading">
                <h1>Your people</h1>
                <button
                  type="button"
                  className="pulse-new-conversation"
                  onClick={() => setShowNewChat(value => !value)}
                  aria-expanded={showNewChat}
                >
                  <Plus size={17} /> {showNewChat ? 'Close' : 'New chat'}
                </button>
              </div>

              <label className="pulse-search">
                <Search size={17} />
                <input
                  value={conversationSearch}
                  onChange={event => setConversationSearch(event.target.value)}
                  placeholder="Search conversations"
                />
              </label>

              <div className="pulse-inbox-filters" aria-label="Filter conversations">
                <button
                  type="button"
                  className={inboxFilter === 'all' ? 'active' : ''}
                  onClick={() => setInboxFilter('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className={inboxFilter === 'unread' ? 'active' : ''}
                  onClick={() => setInboxFilter('unread')}
                >
                  Unread
                </button>
                <button
                  type="button"
                  className={inboxFilter === 'pinned' ? 'active' : ''}
                  onClick={() => setInboxFilter('pinned')}
                >
                  Pinned
                </button>
              </div>

              {showNewChat && (
                <div className="pulse-new-chat-people">
                  <div className="pulse-new-chat-heading">
                    <strong>Start a conversation</strong>
                    <span>People who follow you and people you follow</span>
                  </div>
                  {[...new Set([...followingUids, ...followerUids])]
                    .filter(uid => uid !== user.uid)
                    .map(uid => {
                      const person = relationshipProfiles[uid];
                      if (!person) return null;

                      const followsYou = followerUids.includes(uid);
                      const youFollow = followingUids.includes(uid);

                      return (
                        <button
                          type="button"
                          className="pulse-new-chat-person"
                          key={uid}
                          onClick={() => void openMessage(person)}
                        >
                          <Avatar name={person.displayName} photoURL={person.photoURL} />
                          <span>
                            <strong>{person.displayName}</strong>
                            <small>
                              @{person.username} · {[
                                youFollow ? 'Following' : '',
                                followsYou ? 'Follows you' : '',
                              ].filter(Boolean).join(' · ')}
                            </small>
                          </span>
                          <MessageCircle size={18} />
                        </button>
                      );
                    })}
                  {[...new Set([...followingUids, ...followerUids])].length === 0 && (
                    <p className="pulse-new-chat-empty">
                      Your followers and the people you follow will appear here.
                    </p>
                  )}
                </div>
              )}

              <div className={`pulse-inbox-list ${showNewChat ? 'pulse-inbox-list-hidden' : ''}`}>
                {inboxConversations.map(({ conversation, partner, latest, preference, unread }) => (
                  <div
                    key={conversation.id}
                    className={`pulse-conversation ${selectedId === conversation.id ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="pulse-conversation-open"
                      onClick={() => {
                        setSelectedId(conversation.id);
                        setActiveTab('Chats');
                      }}
                    >
                      <Avatar name={partner.displayName} photoURL={partner.photoURL} />
                      <span className="pulse-conversation-copy">
                        <strong>{partner.displayName}</strong>
                        <small>
                          {latest
                            ? `${latest.senderId === user.uid ? 'You: ' : ''}${latest.text}`
                            : `@${partner.username} · Start a conversation`}
                        </small>
                      </span>
                      <span className="pulse-conversation-meta">
                        {latest ? inboxDateLabel(latest.createdAt) : ''}
                        {unread && <span className="pulse-unread-dot" aria-label="Unread message" />}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`pulse-pin-button ${preference?.pinned ? 'pinned' : ''}`}
                      aria-label={preference?.pinned ? 'Unpin conversation' : 'Pin conversation'}
                      title={preference?.pinned ? 'Unpin conversation' : 'Pin conversation'}
                      onClick={() => {
                        void setConversationPinned(
                          user.uid,
                          conversation.id,
                          !preference?.pinned,
                        ).catch(err => {
                          setError(err instanceof Error ? err.message : 'Could not update pinned conversation.');
                        });
                      }}
                    >
                      <Pin size={15} />
                    </button>
                  </div>
                ))}

                {inboxConversations.length === 0 && (
                  <div className="pulse-empty-small">
                    <MessageCircle size={25} />
                    <strong>
                      {conversations.length === 0 ? 'Your inbox is ready' : inboxFilter === 'unread' ? 'No unread conversations' : inboxFilter === 'pinned' ? 'No pinned conversations' : 'No matching conversations'}
                    </strong>
                    <p>
                      {conversations.length === 0
                        ? 'Find people on PULSE and start your first conversation. Your chats will appear here.'
                        : 'Try another name, username or message keyword.'}
                    </p>
                    {conversations.length === 0 && (
                      <button onClick={() => setActiveTab('Explore')}>Discover members</button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {selectedId && (
              <div className="pulse-chat-window">
                <>
                  <div ref={conversationHeadingRef} className="pulse-chat-heading">
                    <button
                      type="button"
                      className="pulse-back-button"
                      aria-label="Back to conversations"
                      title="Back to conversations"
                      onClick={() => {
                        setSelectedId(null);
                        setCallMenuOpen(false);
                        setConversationMenuOpen(false);
                      }}
                    >
                      <ArrowLeft size={20} />
                    </button>
                    <button
                      type="button"
                      className="pulse-chat-profile-trigger"
                      disabled={!selectedPerson}
                      onClick={() => {
                        if (!selectedPerson) return;
                        window.history.pushState(
                          {
                            ...(window.history.state && typeof window.history.state === 'object'
                              ? window.history.state
                              : {}),
                            pulseContactProfile: true,
                          },
                          '',
                          window.location.href,
                        );
                        setViewedProfile(selectedPerson);
                        setActiveTab('Profile');
                        setConversationMenuOpen(false);
                      }}
                    >
                      <Avatar
                        name={selectedPerson?.displayName ?? 'PULSE member'}
                        photoURL={selectedPerson?.photoURL}
                      />
                      <span className="pulse-chat-contact-identity">
                        <strong>{selectedPerson?.displayName ?? 'PULSE member'}</strong>
                        <small>{selectedPerson ? `@${selectedPerson.username}` : 'Private conversation'}</small>
                      </span>
                    </button>

                    <div className="pulse-chat-presence-slot" aria-live="polite">
                      {selectedPerson && contactPresence.available ? (
                        <span className={`pulse-chat-presence-label ${contactPresence.online ? 'online' : 'offline'}`}>
                          <span />
                          {contactPresence.online
                            ? 'Online'
                            : formatPresenceLastSeen(contactPresence.lastSeen, presenceNow)}
                        </span>
                      ) : (
                        <span className="pulse-chat-presence-label"> </span>
                      )}
                    </div>

                    <div className="pulse-chat-call-actions">
                      <div className="pulse-call-dropdown-wrap">
                        <button
                          type="button"
                          className="pulse-call-dropdown-trigger"
                          title="Calling options"
                          aria-label="Open voice and video calling options"
                          aria-haspopup="menu"
                          aria-expanded={callMenuOpen}
                          onClick={() => {
                            setCallMenuOpen(value => !value);
                            setConversationMenuOpen(false);
                          }}
                        >
                          <Phone size={18} />
                          <ChevronDown size={14} />
                        </button>
                        {callMenuOpen && (
                          <div className="pulse-call-dropdown" role="menu" aria-label="Calling options">
                            <button type="button" role="menuitem" disabled title="Voice calling will be available in the WebRTC audio/video milestone">
                              <Phone size={16} />
                              <span>Voice call</span>
                              <small>Coming soon</small>
                            </button>
                            <button type="button" role="menuitem" disabled title="Video calling will be available in the WebRTC audio/video milestone">
                              <Video size={16} />
                              <span>Video call</span>
                              <small>Coming soon</small>
                            </button>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="pulse-chat-menu-trigger"
                        title="Conversation options"
                        aria-label="Open conversation options"
                        aria-haspopup="menu"
                        aria-expanded={conversationMenuOpen}
                        onClick={() => setConversationMenuOpen(value => !value)}
                      >
                        <MoreVertical size={19} />
                      </button>
                    </div>
                  </div>

                  {conversationMenuOpen && (
                    <div
                      ref={conversationMenuRef}
                      className="pulse-conversation-menu"
                      role="menu"
                      aria-label={selectedMessage ? 'Selected message options' : 'Conversation options'}
                    >
                      {selectedMessage ? (
                        <>
                          <div className="pulse-context-menu-heading">
                            <strong>Message options</strong>
                            <small>{selectedMessage.text || selectedMessage.attachmentName || 'Shared attachment'}</small>
                          </div>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              startReply(selectedMessage);
                              setConversationMenuOpen(false);
                              setSelectedMessageId(null);
                            }}
                          >
                            <Reply size={17} /> Reply
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={async () => {
                              const pinned = pinnedMessageIds.includes(selectedMessage.id);
                              try {
                                await setConversationPinnedMessage(
                                  user.uid,
                                  selectedId!,
                                  selectedMessage.id,
                                  !pinned,
                                );
                                setConversationMenuOpen(false);
                                setSelectedMessageId(null);
                              } catch (actionError) {
                                setError(actionError instanceof Error ? actionError.message : 'Could not update pinned message.');
                              }
                            }}
                          >
                            <Pin size={17} /> {pinnedMessageIds.includes(selectedMessage.id) ? 'Unpin message' : 'Pin message'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={!selectedMessage.text}
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(selectedMessage.text);
                                setConversationMenuOpen(false);
                                setSelectedMessageId(null);
                              } catch {
                                setError('Clipboard access is unavailable in this browser.');
                              }
                            }}
                          >
                            <Copy size={17} /> Copy text
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setConversationMenuOpen(false);
                              setSelectedMessageId(null);
                            }}
                          >
                            <X size={17} /> Dismiss selection
                          </button>
                        </>
                      ) : (
                        <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConversationMenuOpen(false);
                          if (!selectedPerson) return;
                          window.history.pushState(
                            {
                              ...(window.history.state && typeof window.history.state === 'object'
                                ? window.history.state
                                : {}),
                              pulseContactProfile: true,
                            },
                            '',
                            window.location.href,
                          );
                          setViewedProfile(selectedPerson);
                          setActiveTab('Profile');
                        }}
                      >
                        <UserRound size={17} /> View contact
                      </button>

                      <div className="pulse-conversation-menu-divider" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConversationMenuOpen(false);
                          setAppearanceOpen(true);
                        }}
                      >
                        <Palette size={17} /> Chat theme
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConversationMenuOpen(false);
                          setMessageSearchQuery('');
                          setMessageSearchOpen(true);
                        }}
                      >
                        <Search size={17} /> Search messages
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConversationMenuOpen(false);
                          setMediaBrowserOpen(true);
                        }}
                      >
                        <Camera size={17} /> Media, links and documents
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConversationMenuOpen(false);
                          setPinnedMessagesOpen(true);
                        }}
                      >
                        <Pin size={17} /> Pinned messages
                        {pinnedMessages.length > 0 && <small>{pinnedMessages.length}</small>}
                      </button>

                      <div className="pulse-conversation-menu-divider" />

                      <button type="button" role="menuitem" disabled title="Conversation notification controls are being implemented">
                        <Bell size={17} /> Mute notifications
                        <small>Coming soon</small>
                      </button>

                      <button type="button" role="menuitem" disabled title="Disappearing messages are being implemented">
                        <X size={17} /> Disappearing messages
                        <small>Coming soon</small>
                      </button>
                        </>
                      )}
                    </div>
                  )}

                  {messageSearchOpen && selectedId && (
                    <section className="pulse-message-search" aria-label="Search conversation messages">
                      <div className="pulse-message-search-heading">
                        <div>
                          <strong>Search messages</strong>
                          <small>Search text and attachment names in this conversation.</small>
                        </div>
                        <button
                          type="button"
                          aria-label="Close message search"
                          onClick={() => {
                            setMessageSearchOpen(false);
                            setMessageSearchQuery('');
                          }}
                        >
                          <X size={18} />
                        </button>
                      </div>

                      <div className="pulse-message-search-input">
                        <Search size={17} />
                        <input
                          autoFocus
                          type="search"
                          value={messageSearchQuery}
                          onChange={event => setMessageSearchQuery(event.target.value)}
                          placeholder="Search this conversation…"
                          aria-label="Search this conversation"
                        />
                        {messageSearchQuery && (
                          <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => setMessageSearchQuery('')}
                          >
                            <X size={15} />
                          </button>
                        )}
                      </div>

                      <div className="pulse-message-search-results" aria-live="polite">
                        {!normalizedMessageSearch ? (
                          <p className="pulse-message-search-hint">
                            Enter a word, phrase or attachment name to search.
                          </p>
                        ) : messageSearchResults.length === 0 ? (
                          <p className="pulse-message-search-hint">
                            No messages found for “{messageSearchQuery.trim()}”.
                          </p>
                        ) : (
                          <>
                            <div className="pulse-message-search-count">
                              {messageSearchResults.length} {messageSearchResults.length === 1 ? 'result' : 'results'}
                            </div>
                            {messageSearchResults.map(item => (
                              <button
                                type="button"
                                className="pulse-message-search-result"
                                key={item.id}
                                onClick={() => {
                                  setMessageSearchOpen(false);
                                  window.requestAnimationFrame(() => {
                                    document
                                      .getElementById(`pulse-message-${item.id}`)
                                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  });
                                }}
                              >
                                <span className="pulse-message-search-result-top">
                                  <strong>
                                    {item.senderId === user?.uid
                                      ? 'You'
                                      : selectedPerson?.displayName || 'Contact'}
                                  </strong>
                                  <small>{timestampLabel(item.createdAt)}</small>
                                </span>
                                <span className="pulse-message-search-result-text">
                                  {item.text || item.attachmentName || 'Shared attachment'}
                                </span>
                                {item.type !== 'text' && (
                                  <small className="pulse-message-search-attachment">
                                    {item.type.toUpperCase()} attachment
                                  </small>
                                )}
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    </section>
                  )}

                  {mediaBrowserOpen && selectedId && (
                    <section className="pulse-conversation-library" aria-label="Conversation media">
                      <div className="pulse-library-heading">
                        <div>
                          <strong>Media, links and documents</strong>
                          <small>{conversationMedia.length} shared files · {conversationLinks.length} links</small>
                        </div>
                        <button type="button" aria-label="Close media library" onClick={() => setMediaBrowserOpen(false)}>
                          <X size={18} />
                        </button>
                      </div>

                      <div className="pulse-library-section">
                        <strong>Shared media and documents</strong>
                        {conversationMedia.length === 0 ? (
                          <p className="pulse-library-empty">No files have been shared in this conversation yet.</p>
                        ) : (
                          <div className="pulse-library-grid">
                            {[...conversationMedia].reverse().map(item => (
                              <a className="pulse-library-item" href={item.attachmentURL} target="_blank" rel="noreferrer" key={item.id}>
                                {item.type === 'image' ? (
                                  <img src={item.attachmentURL} alt={item.attachmentName || 'Shared image'} loading="lazy" />
                                ) : item.type === 'video' ? (
                                  <video src={item.attachmentURL} preload="metadata" />
                                ) : (
                                  <span className="pulse-library-document">
                                    <strong>DOC</strong>
                                    <small>{item.attachmentContentType || 'Document'}</small>
                                  </span>
                                )}
                                <span className="pulse-library-file-name">{item.attachmentName || item.type}</span>
                                <small>{timestampLabel(item.createdAt)}</small>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pulse-library-section">
                        <strong>Shared links</strong>
                        {conversationLinks.length === 0 ? (
                          <p className="pulse-library-empty">No links have been shared in this conversation yet.</p>
                        ) : (
                          <div className="pulse-shared-links">
                            {[...conversationLinks].reverse().map(link => (
                              <a href={link.url} target="_blank" rel="noopener noreferrer" key={link.id}>
                                <span>{link.url}</span>
                                <small>{link.message.senderId === user?.uid ? 'You' : selectedPerson?.displayName || 'Contact'} · {timestampLabel(link.message.createdAt)}</small>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  {pinnedMessagesOpen && selectedId && user && (
                    <section className="pulse-conversation-library" aria-label="Pinned messages">
                      <div className="pulse-library-heading">
                        <div>
                          <strong>Pinned messages</strong>
                          <small>Private to your PULSE account</small>
                        </div>
                        <button type="button" aria-label="Close pinned messages" onClick={() => setPinnedMessagesOpen(false)}>
                          <X size={18} />
                        </button>
                      </div>
                      {pinnedMessages.length === 0 ? (
                        <p className="pulse-library-empty">No pinned messages yet. Select a message and choose Pin to save it here.</p>
                      ) : (
                        <div className="pulse-pinned-list">
                          {pinnedMessages.map(item => (
                            <button type="button" className="pulse-pinned-item" key={item.id} onClick={() => {
                              setPinnedMessagesOpen(false);
                              window.requestAnimationFrame(() => {
                                document.getElementById(`pulse-message-${item.id}`)
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              });
                            }}>
                              <strong>{item.senderId === user.uid ? 'You' : selectedPerson?.displayName || 'Contact'}</strong>
                              <span>{item.text || item.attachmentName || 'Shared attachment'}</span>
                              <small>{timestampLabel(item.createdAt)}</small>
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {appearanceOpen && selectedId && user && (
                    <section className="pulse-appearance-panel" aria-label="Conversation appearance">
                      <div className="pulse-appearance-heading">
                        <div>
                          <strong>Chat appearance</strong>
                          <small>Personal settings for this conversation.</small>
                        </div>
                        <button type="button" aria-label="Close appearance settings" onClick={() => void discardAppearanceChanges()}>
                          <X size={17} />
                        </button>
                      </div>

                      <div className="pulse-appearance-scroll">
                      <div
                        className="pulse-appearance-preview"
                        data-theme={appearanceDraft.theme}
                        data-background={appearanceDraft.background}
                        data-font-size={appearanceDraft.fontSize}
                        data-bubble-style={appearanceDraft.bubbleStyle}
                        data-wallpaper={appearanceDraft.wallpaperId ?? 'none'}
                        data-brightness={appearanceDraft.brightness ?? 68}
                        data-bubble-opacity={appearanceDraft.bubbleOpacity ?? 100}
                        style={{
                          '--pulse-sent-bubble': appearanceDraft.sentBubbleColor ?? '#2459a6',
                          '--pulse-received-bubble': appearanceDraft.receivedBubbleColor ?? '#202a38',
                          '--pulse-bubble-opacity': (appearanceDraft.bubbleOpacity ?? 100) / 100,
                          '--pulse-wallpaper-dim': Math.max(0, (100 - (appearanceDraft.brightness ?? 68)) / 100 * 0.72),
                          ...(appearanceDraft.wallpaperURL ? {
                            backgroundImage: `url("${appearanceDraft.wallpaperURL}")`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                          } : {}),
                        } as CSSProperties}
                      >
                        <div className="pulse-appearance-preview-heading">
                          <strong>Live preview</strong>
                          <span>Changes appear here before saving</span>
                        </div>
                        <div className="pulse-appearance-preview-messages">
                          <div className="pulse-preview-bubble incoming">
                            Hey! How are you?
                            <small>10:42</small>
                          </div>
                          <div className="pulse-preview-bubble outgoing">
                            I'm good, thanks!
                            <small>10:43 <span className="pulse-read-receipt is-read">✓✓</span></small>
                          </div>
                        </div>
                      </div>

                      <div className="pulse-appearance-grid">
                        <label>Theme
                          <select value={appearanceDraft.theme} onChange={event => setAppearanceDraft(v => ({ ...v, theme: event.target.value as PulseConversationAppearance['theme'] }))}>
                            <option value="midnight">Classic Dark</option>
                            <option value="pulse-blue">PULSE Blue</option>
                            <option value="ocean">Oceanic</option>
                            <option value="light">Classic Light</option>
                            <option value="amoled">AMOLED Black</option>
                          </select>
                        </label>
                        <label>Background
                          <select value={appearanceDraft.background} onChange={event => setAppearanceDraft(v => ({ ...v, background: event.target.value as PulseConversationAppearance['background'] }))}>
                            <option value="plain">Plain</option>
                            <option value="gradient">Gradient</option>
                            <option value="dots">Subtle dots</option>
                          </select>
                        </label>
                        <label>Message font
                          <select value={appearanceDraft.fontSize} onChange={event => setAppearanceDraft(v => ({ ...v, fontSize: event.target.value as PulseConversationAppearance['fontSize'] }))}>
                            <option value="small">Small</option>
                            <option value="medium">Medium</option>
                            <option value="large">Large</option>
                          </select>
                        </label>
                        <label>Bubble shape
                          <select value={appearanceDraft.bubbleStyle} onChange={event => setAppearanceDraft(v => ({ ...v, bubbleStyle: event.target.value as PulseConversationAppearance['bubbleStyle'] }))}>
                            <option value="rounded">Classic rounded</option>
                            <option value="soft">Soft rounded</option>
                            <option value="square">Square</option>
                            <option value="compact">Compact</option>
                            <option value="whatsapp">WhatsApp style</option>
                            <option value="messenger">Messenger style</option>
                            <option value="pill">Pill</option>
                            <option value="minimal">Minimal / flat</option>
                          </select>
                        </label>
                      </div>

                      <section className="pulse-theme-library" aria-label="Wallpaper library">
                        <div className="pulse-theme-section-heading">
                          <strong>Wallpaper library</strong>
                          <small>Choose a background for this conversation.</small>
                        </div>

                        <div className="pulse-wallpaper-grid">
                          {([
                            ['none', 'Original', 'original'],
                            ['minimal', 'Minimal', 'minimal'],
                            ['doodle', 'Doodles', 'doodle'],
                            ['nature-ocean', 'Ocean', 'ocean'],
                            ['nature-forest', 'Forest', 'forest'],
                            ['nature-mountains', 'Mountains', 'mountains'],
                            ['nature-sunset', 'Sunset', 'sunset'],
                            ['aurora', 'Aurora', 'aurora'],
                          ] as const).map(([id, label, preview]) => (
                            <button
                              key={id}
                              type="button"
                              className="pulse-wallpaper-choice"
                              data-wallpaper-preview={preview}
                              data-selected={(appearanceDraft.wallpaperId ?? 'none') === id}
                              aria-pressed={(appearanceDraft.wallpaperId ?? 'none') === id}
                              onClick={async () => {
                                // Remove an uploaded draft wallpaper when it is
                                // replaced by a built-in wallpaper. Saved files
                                // are protected by cleanUnsavedWallpaper().
                                await cleanUnsavedWallpaper(appearanceDraft.wallpaperPath);

                                setAppearanceDraft(v => ({
                                  ...v,
                                  wallpaperId: id,
                                  wallpaperMotion: id === 'aurora' ? 'aurora' : 'none',
                                  wallpaperURL: null,
                                  wallpaperPath: null,
                                }));
                              }}
                            >
                              <span className="pulse-wallpaper-swatch" />
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>
                      </section>

                      <section className="pulse-theme-controls" aria-label="Message appearance controls">
                        <div className="pulse-theme-section-heading">
                          <strong>Message bubbles</strong>
                          <small>Personalise incoming and outgoing messages.</small>
                        </div>

                        <div className="pulse-bubble-color-editors">
                          {([
                            { key: 'sentBubbleColor', label: 'Sent messages', fallback: '#2459a6' },
                            { key: 'receivedBubbleColor', label: 'Received messages', fallback: '#202a38' },
                          ] as const).map(({ key, label, fallback }) => {
                            const selectedColor = appearanceDraft[key] ?? fallback;
                            const hue = hexToHsl(selectedColor);

                            return (
                              <div className="pulse-bubble-color-editor" key={key}>
                                <div className="pulse-bubble-color-title">
                                  <strong>{label}</strong>
                                  <span>{selectedColor.toUpperCase()}</span>
                                </div>

                                <div className="pulse-bubble-color-palette">
                                  {BUBBLE_COLOR_PALETTE.map(color => (
                                    <button
                                      key={color}
                                      type="button"
                                      className="pulse-bubble-color-swatch"
                                      style={{ backgroundColor: color }}
                                      data-selected={selectedColor.toLowerCase() === color}
                                      aria-label={`${label} colour ${color}`}
                                      aria-pressed={selectedColor.toLowerCase() === color}
                                      onClick={() => setAppearanceDraft(v => ({
                                        ...v, [key]: color,
                                      }))}
                                    />
                                  ))}
                                </div>

                                <label className="pulse-bubble-hue-control">
                                  <span>
                                    Adjust colour
                                    <strong>{Math.round(hue.h)}°</strong>
                                  </span>
                                  <input
                                    type="range"
                                    min="0"
                                    max="359"
                                    step="1"
                                    value={Math.round(hue.h)}
                                    onChange={event => setAppearanceDraft(v => ({
                                      ...v,
                                      [key]: hslToHex(
                                        Number(event.target.value),
                                        Math.max(55, hue.s),
                                        hue.l,
                                      ),
                                    }))}
                                  />
                                </label>
                              </div>
                            );
                          })}
                        </div>

                        <label className="pulse-theme-range">
                          <span>Background brightness <strong>{appearanceDraft.brightness ?? 68}%</strong></span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            step="1"
                            value={appearanceDraft.brightness ?? 68}
                            onChange={event => setAppearanceDraft(v => ({
                              ...v, brightness: Number(event.target.value),
                            }))}
                          />
                        </label>

                        <label className="pulse-theme-range">
                          <span>Bubble transparency <strong>{appearanceDraft.bubbleOpacity ?? 100}%</strong></span>
                          <input
                            type="range"
                            min="50"
                            max="100"
                            step="1"
                            value={appearanceDraft.bubbleOpacity ?? 100}
                            onChange={event => setAppearanceDraft(v => ({
                              ...v, bubbleOpacity: Number(event.target.value),
                            }))}
                          />
                        </label>

                        <label className="pulse-theme-motion">
                          <span>Wallpaper motion</span>
                          <select
                            value={appearanceDraft.wallpaperMotion ?? 'none'}
                            onChange={event => setAppearanceDraft(v => ({
                              ...v,
                              wallpaperMotion: event.target.value as NonNullable<PulseConversationAppearance['wallpaperMotion']>,
                            }))}
                          >
                            <option value="none">Still wallpaper</option>
                            <option value="aurora">Moving aurora</option>
                            <option value="flow">Flowing gradient</option>
                          </select>
                        </label>
                      </section>

                      <label className="pulse-wallpaper-upload">
                        <Camera size={16} /> Upload wallpaper
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={appearanceSaving}
                          onChange={async event => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = '';
                            if (!file || !user || !selectedId) return;
                            if (file.size > 8 * 1024 * 1024) {
                              setError('Choose a wallpaper smaller than 8 MB.');
                              return;
                            }
                            try {
                              setAppearanceSaving(true);
                              const uploaded = await uploadConversationWallpaper(user.uid, selectedId, file);
                              await cleanUnsavedWallpaper(appearanceDraft.wallpaperPath);
              setAppearanceDraft(v => ({ ...v, wallpaperURL: uploaded.url, wallpaperPath: uploaded.path }));
                              setError('');
                            } catch (uploadError) {
                              setError(uploadError instanceof Error ? uploadError.message : 'Wallpaper upload failed.');
                            } finally {
                              setAppearanceSaving(false);
                            }
                          }}
                        />
                      </label>

                      {appearanceDraft.wallpaperURL && (
                        <button type="button" className="pulse-wallpaper-remove" onClick={async () => {
                          await cleanUnsavedWallpaper(appearanceDraft.wallpaperPath);
                          setAppearanceDraft(v => ({ ...v, wallpaperURL: null, wallpaperPath: null }));
                        }}>
                          Remove custom wallpaper
                        </button>
                      )}

                      </div>

                      <div className="pulse-appearance-actions">
                        <button
                          type="button"
                          disabled={appearanceSaving}
                          onClick={async () => {
                            await cleanUnsavedWallpaper(appearanceDraft.wallpaperPath);
                            setAppearanceDraft({
                              theme: 'midnight',
                              background: 'plain',
                              fontSize: 'medium',
                              bubbleStyle: 'rounded',
                              wallpaperURL: null,
                              wallpaperPath: null,
                              wallpaperId: 'none',
                              wallpaperMotion: 'none',
                              sentBubbleColor: '#2459a6',
                              receivedBubbleColor: '#202a38',
                              brightness: 68,
                              bubbleOpacity: 100,
                            });
                          }}
                        >Reset preview</button>
                        <button
                          type="button"
                          disabled={appearanceSaving}
                          onClick={() => void discardAppearanceChanges()}
                        >Cancel</button>
                        <button
                          type="button"
                          disabled={appearanceSaving}
                          onClick={async () => {
                            if (appearanceSaving) return;

                            setAppearanceSaving(true);
                            try {
                              const savedAppearance = { ...appearanceDraft };
                              const previousWallpaperPath =
                                savedConversationAppearance?.wallpaperPath ?? null;

                              await setConversationAppearance(
                                user.uid,
                                selectedId,
                                savedAppearance,
                              );

                              // Update the active conversation immediately instead of
                              // waiting for the Firestore preferences listener.
                              setConversationPreferences(current => ({
                                ...current,
                                [selectedId]: {
                                  ...current[selectedId],
                                  appearance: savedAppearance,
                                },
                              }));
                              setAppearanceDraft(savedAppearance);
                              setAppearanceOpen(false);
                              setError('');

                              // Storage cleanup must not delay the successful save UI.
                              if (
                                previousWallpaperPath &&
                                previousWallpaperPath !== savedAppearance.wallpaperPath
                              ) {
                                void removeConversationWallpaper(previousWallpaperPath)
                                  .catch(cleanupError => {
                                    console.warn(
                                      'Appearance saved, but the previous wallpaper could not be deleted:',
                                      cleanupError,
                                    );
                                  });
                              }
                            } catch (saveError) {
                              setError(saveError instanceof Error
                                ? saveError.message
                                : 'Could not save chat appearance.');
                            } finally {
                              setAppearanceSaving(false);
                            }
                          }}
                        >
                          {appearanceSaving ? 'Saving…' : 'Save appearance'}
                        </button>
                      </div>
                    </section>
                  )}

                  <div
                    className="pulse-message-list"
                    data-theme={appearanceDraft.theme}
                    data-background={appearanceDraft.background}
                    data-font-size={appearanceDraft.fontSize}
                    data-bubble-style={appearanceDraft.bubbleStyle}
                    data-wallpaper={appearanceDraft.wallpaperId ?? 'none'}
                    data-motion={appearanceDraft.wallpaperMotion ?? 'none'}
                    data-brightness={appearanceDraft.brightness ?? 68}
                    data-bubble-opacity={appearanceDraft.bubbleOpacity ?? 100}
                    style={{
                      '--pulse-sent-bubble': appearanceDraft.sentBubbleColor ?? '#2459a6',
                      '--pulse-received-bubble': appearanceDraft.receivedBubbleColor ?? '#202a38',
                      '--pulse-bubble-opacity': (appearanceDraft.bubbleOpacity ?? 100) / 100,
                      '--pulse-wallpaper-dim': Math.max(0, (100 - (appearanceDraft.brightness ?? 68)) / 100 * 0.72),
                      ...(appearanceDraft.wallpaperURL ? {
                        backgroundImage: `url("${appearanceDraft.wallpaperURL}")`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      } : {}),
                    } as CSSProperties}
                  >
                    {messages.length === 0 ? (
                      <div className="pulse-empty-chat">
                        <ShieldCheck size={27} />
                        <strong>Start a private conversation</strong>
                        <p>Your messages are stored in your PULSE account and synchronized live.</p>
                      </div>
                    ) : messages.map((item, index) => {
                      const mine = item.senderId === user.uid;
                      const currentDateLabel = messageDateSeparatorLabel(item.createdAt);
                      const previousDateLabel = index > 0
                        ? messageDateSeparatorLabel(messages[index - 1].createdAt)
                        : '';
                      const showDateSeparator = Boolean(
                        currentDateLabel && currentDateLabel !== previousDateLabel
                      );
                      const recipientReadAt = selectedPerson?.uid
                        ? timestampMillis(readReceipts[selectedPerson.uid]?.lastReadAt)
                        : 0;
                      const messageCreatedAt = timestampMillis(item.createdAt);
                      const wasRead = mine
                        && messageCreatedAt > 0
                        && recipientReadAt >= messageCreatedAt;
                      return (
                        <Fragment key={item.id}>
                          {showDateSeparator && (
                            <div className="pulse-date-separator" role="separator">
                              <span>{currentDateLabel}</span>
                            </div>
                          )}
                          <div
                          id={`pulse-message-${item.id}`}
                          className={`pulse-message-row ${mine ? 'mine' : ''}${selectedMessageId === item.id ? ' is-selected' : ''}`}
                          onClick={() => {
                            if (suppressMessageClickRef.current) {
                              suppressMessageClickRef.current = false;
                              return;
                            }
                            setSelectedMessageId(current => current === item.id ? null : item.id);
                            setConversationMenuOpen(false);
                          }}
                          onTouchStart={event => {
                            const touch = event.touches[0];
                            if (!touch) return;
                            touchStartRef.current = {
                              x: touch.clientX,
                              y: touch.clientY,
                            };
                            suppressMessageClickRef.current = false;

                            if (longPressTimerRef.current !== null) {
                              window.clearTimeout(longPressTimerRef.current);
                            }
                            longPressTimerRef.current = window.setTimeout(() => {
                              setSelectedMessageId(item.id);
                              setConversationMenuOpen(false);
                              suppressMessageClickRef.current = true;
                              longPressTimerRef.current = null;
                            }, 520);
                          }}
                          onTouchMove={event => {
                            const touch = event.touches[0];
                            const start = touchStartRef.current;
                            if (!touch || !start) return;

                            const dx = touch.clientX - start.x;
                            const dy = touch.clientY - start.y;

                            if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
                              if (longPressTimerRef.current !== null) {
                                window.clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                            }

                            if (dx > 58 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                              if (longPressTimerRef.current !== null) {
                                window.clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                              touchStartRef.current = null;
                              suppressMessageClickRef.current = true;
                              if (event.cancelable) event.preventDefault();
                              startReply(item);
                            }
                          }}
                          onTouchEnd={() => {
                            if (longPressTimerRef.current !== null) {
                              window.clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                            touchStartRef.current = null;
                            if (suppressMessageClickRef.current) {
                              window.setTimeout(() => {
                                suppressMessageClickRef.current = false;
                              }, 500);
                            }
                          }}
                          onTouchCancel={() => {
                            if (longPressTimerRef.current !== null) {
                              window.clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                            touchStartRef.current = null;
                          }}
                          onContextMenu={event => {
                            event.preventDefault();
                            setSelectedMessageId(item.id);
                            setConversationMenuOpen(false);
                          }}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setSelectedMessageId(current => current === item.id ? null : item.id);
                            }
                          }}
                          tabIndex={0}
                          aria-label={`Message from ${mine ? 'you' : selectedPerson?.displayName || 'contact'}. Select for reactions and message options.`}
                        >
                          {selectedMessageId === item.id && (
                            <div className="pulse-message-reaction-picker" aria-label="Add a reaction">
                              {MESSAGE_REACTION_EMOJIS.map(emoji => {
                                const ownReaction = (messageReactions[item.id] ?? [])
                                  .find(reaction => reaction.uid === user.uid)?.emoji;
                                return (
                                  <button
                                    type="button"
                                    key={emoji}
                                    className={ownReaction === emoji ? 'is-active' : ''}
                                    aria-label={`${ownReaction === emoji ? 'Remove' : 'React with'} ${emoji}`}
                                    aria-pressed={ownReaction === emoji}
                                    onClick={async event => {
                                      event.stopPropagation();
                                      try {
                                        await setMessageReaction(
                                          user.uid,
                                          selectedId!,
                                          item.id,
                                          ownReaction === emoji ? null : emoji,
                                        );
                                        setSelectedMessageId(current =>
                                          current === item.id ? null : current,
                                        );
                                      } catch (actionError) {
                                        setError(actionError instanceof Error
                                          ? actionError.message
                                          : 'Could not save reaction.');
                                      }
                                    }}
                                  >
                                    {emoji}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          <div className={`pulse-message-bubble${(messageReactions[item.id] ?? []).length > 0 ? ' has-reactions' : ''}`}>
                            {item.replyTo && (
                              <button
                                type="button"
                                className="pulse-message-quote"
                                onClick={event => {
                                  event.stopPropagation();
                                  jumpToQuotedMessage(item.replyTo!.messageId);
                                }}
                                aria-label={`Jump to message from ${item.replyTo.senderName}`}
                              >
                                <strong>{item.replyTo.senderName}</strong>
                                <span>
                                  {item.replyTo.type === 'image' ? 'Photo' :
                                   item.replyTo.type === 'video' ? 'Video' :
                                   item.replyTo.type === 'document'
                                     ? (item.replyTo.attachmentName || 'Document')
                                     : (item.replyTo.text || 'Message')}
                                </span>
                              </button>
                            )}
                            {item.type === 'image' && item.attachmentURL && (
                              <a href={item.attachmentURL} target="_blank" rel="noreferrer">
                                <img className="pulse-chat-attachment-image" src={item.attachmentURL} alt={item.attachmentName || 'Shared image'} />
                              </a>
                            )}
                            {item.type === 'video' && item.attachmentURL && (
                              <video className="pulse-chat-attachment-video" src={item.attachmentURL} controls preload="metadata" />
                            )}
                            {item.type === 'document' && item.attachmentURL && (
                              <a className="pulse-chat-document" href={item.attachmentURL} target="_blank" rel="noreferrer">
                                {item.attachmentName || 'Open document'}
                              </a>
                            )}
                            {item.type === 'text' && <span>{item.text}</span>}
                            {pinnedMessageIds.includes(item.id) && (
                              <span className="pulse-message-pinned-indicator" title="Pinned message">
                                <Pin size={11} /> Pinned
                              </span>
                            )}
                            <small className="pulse-message-meta">
                              <span>{timestampLabel(item.createdAt)}</span>
                              {mine && (
                                <span
                                  className={`pulse-read-receipt${wasRead ? ' is-read' : ''}`}
                                  aria-label={wasRead ? 'Read' : 'Unread'}
                                  title={wasRead ? 'Read' : 'Sent, not yet read'}
                                >✓✓</span>
                              )}
                            </small>
                            {(messageReactions[item.id] ?? []).length > 0 && (
                              <div className="pulse-message-reaction-summary" aria-label="Message reactions">
                                {MESSAGE_REACTION_EMOJIS.map(emoji => {
                                  const count = (messageReactions[item.id] ?? [])
                                    .filter(reaction => reaction.emoji === emoji).length;
                                  if (!count) return null;
                                  const own = (messageReactions[item.id] ?? [])
                                    .some(reaction => reaction.uid === user.uid && reaction.emoji === emoji);
                                  return (
                                    <span key={emoji} className={own ? 'is-own-reaction' : ''}>
                                      {emoji}<small>{count}</small>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          </div>
                        </Fragment>
                      );
                    })}
                  </div>

                  <div className="pulse-composer-dock">
                  {attachmentBusy && (
                    <div className="pulse-upload-progress">
                      <span>Uploading attachment… {attachmentProgress}%</span>
                      <progress value={attachmentProgress} max="100" />
                    </div>
                  )}
                  {replyingTo && (
                    <div className="pulse-reply-composer-preview">
                      <div>
                        <strong>Replying to {
                          replyingTo.senderId === user?.uid
                            ? 'yourself'
                            : (selectedPerson?.displayName || 'Contact')
                        }</strong>
                        <span>
                          {replyingTo.type === 'image' ? 'Photo' :
                           replyingTo.type === 'video' ? 'Video' :
                           replyingTo.type === 'document'
                             ? (replyingTo.attachmentName || 'Document')
                             : (replyingTo.text || 'Message')}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Cancel reply"
                        onClick={() => setReplyingTo(null)}
                      >
                        <X size={17} />
                      </button>
                    </div>
                  )}
                  <form
                    className="pulse-composer"
                    onSubmit={event => {
                      event.preventDefault();
                      void sendMessage();
                    }}
                  >
                    <label className="pulse-attachment-button" title="Attach a photo, video or document">
                      <Plus size={19} />
                      <input
                        type="file"
                        accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                        disabled={attachmentBusy}
                        onChange={event => {
                          void sendAttachment(event.target.files?.[0]);
                          event.currentTarget.value = '';
                        }}
                      />
                    </label>
                    <label className="pulse-attachment-button pulse-camera-button" title="Take a photo">
                      <Camera size={18} />
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        disabled={attachmentBusy}
                        onChange={event => {
                          void sendAttachment(event.target.files?.[0]);
                          event.currentTarget.value = '';
                        }}
                      />
                    </label>
                    <input
                      value={messageText}
                      onChange={event => setMessageText(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' && !event.shiftKey
                          && document.documentElement.dataset.pulseChatEnterToSend !== 'false') {
                          event.preventDefault();
                          void sendMessage();
                        }
                      }}
                      placeholder="Write a message…"
                      maxLength={5000}
                    />
                    <button type="submit" disabled={!messageText.trim() || sending}>
                      <Send size={18} />
                    </button>
                  </form>
                  </div>
                </>
              </div>
            )}
          </section>
        )}

        {activeTab === 'Create' && (
          <section className="pulse-standard-page pulse-create-page">
            <div className="pulse-create-studio-heading">
              <div>
                <span className="pulse-eyebrow">PULSE CREATIVE STUDIO</span>
                <h1>Create something worth sharing</h1>
                <p className="pulse-lead">Bring your ideas, photos, stories and videos to life.</p>
              </div>
              <div className="pulse-create-studio-badge"><Music2 size={15} /> Your creative space</div>
            </div>

            <div className="pulse-create-format-grid" role="group" aria-label="Choose what to create">
              <button type="button" className={createMode === 'post' ? 'pulse-create-format is-active' : 'pulse-create-format'} onClick={() => { setCreateMode('post'); setCreateTemporary(false); }}>
                <FileText size={20} /><span><strong>Post</strong><small>Thoughts and photos</small></span>
              </button>
              <button type="button" className={createMode === 'story' ? 'pulse-create-format is-active' : 'pulse-create-format'} onClick={() => { setCreateMode('story'); setCreateTemporary(true); }}>
                <Camera size={20} /><span><strong>Story</strong><small>Disappears after 24h</small></span>
              </button>
              <button type="button" className={createMode === 'video' ? 'pulse-create-format is-active' : 'pulse-create-format'} onClick={() => { setCreateMode('video'); setCreateTemporary(false); }}>
                <Film size={20} /><span><strong>Video</strong><small>Vertical video post</small></span>
              </button>
              <button type="button" className={createMode === 'poll' ? 'pulse-create-format is-active' : 'pulse-create-format'} onClick={() => { setCreateMode('poll'); setCreateTemporary(false); }}>
                <ChartNoAxesColumn size={20} /><span><strong>Poll</strong><small>Ask your community</small></span>
              </button>
              <button type="button" className={createMode === 'event' ? 'pulse-create-format is-active' : 'pulse-create-format'} onClick={() => { setCreateMode('event'); setCreateTemporary(false); }}>
                <CalendarDays size={20} /><span><strong>Event</strong><small>Invite people</small></span>
              </button>
              <button type="button" className={createMode === 'live' ? 'pulse-create-format is-active' : 'pulse-create-format'} onClick={() => { setCreateMode('live'); setCreateTemporary(false); setSelectedPublisherOrganization(null); }}>
                <Radio size={20} /><span><strong>Live</strong><small>Broadcast in real time</small></span>
              </button>
            </div>

            {createMode === 'live' ? (
              <section className="pulse-live-studio" aria-label="PULSE Live Studio">
                <div className="pulse-live-studio-copy">
                  <span className="pulse-eyebrow">PULSE LIVE · ZERO-BUDGET MODE</span>
                  <h2>Go live with your community</h2>
                  <p>Broadcast through YouTube, then bring the live player into PULSE. No Cloudflare Stream subscription or PULSE streaming API token is required.</p>
                </div>
                <div className="pulse-live-studio-layout">
                  <div className="pulse-live-preview">
                    {liveActive ? (
                      <div className="pulse-live-preview-placeholder">
                        <Radio size={28} />
                        <span>Your PULSE Live post is published</span>
                        <small>Viewers can watch the YouTube broadcast in the PULSE feed.</small>
                      </div>
                    ) : (
                      <div className="pulse-live-preview-placeholder">
                        <Radio size={28} />
                        <span>Start your broadcast in YouTube first</span>
                        <small>Then paste its live link here to publish it to PULSE.</small>
                      </div>
                    )}
                    {liveActive && <span className="pulse-live-on-air"><i /> LIVE POST</span>}
                  </div>
                  <div className="pulse-live-controls">
                    <label>Broadcast title
                      <input value={liveTitle} onChange={event => setLiveTitle(event.target.value)} maxLength={100} placeholder="What are you going live about?" disabled={liveActive || liveBusy} />
                    </label>
                    <label>YouTube Live link
                      <input type="url" inputMode="url" value={liveYouTubeUrl} onChange={event => setLiveYouTubeUrl(event.target.value)} maxLength={300} placeholder="https://youtube.com/live/…" disabled={liveActive || liveBusy} />
                    </label>
                    <label>Introduction <span>Optional</span>
                      <textarea value={createCaption} onChange={event => setCreateCaption(event.target.value)} maxLength={2200} rows={3} placeholder="Tell viewers what this live session is about…" disabled={liveActive || liveBusy} />
                    </label>
                    <p className="pulse-live-privacy-note">Start and stop the actual camera broadcast in YouTube Studio or the YouTube app. PULSE embeds the video and manages its own feed post, comments and reactions. Use a public or unlisted stream link with embedding enabled. Unlisted is not private. Do not paste private meeting links or share sensitive information.</p>
                    {liveError && <p className="pulse-live-error" role="alert">{liveError}</p>}
                    {liveActive ? (
                      <>
                        <p className="pulse-live-privacy-note">Your PULSE post is live. Ending this post does not stop the broadcast on YouTube; end the stream there as well.</p>
                        <button type="button" className="pulse-live-end-button" onClick={() => void endYouTubeLivePost()} disabled={liveBusy}>
                          {liveBusy ? 'Ending PULSE post…' : 'End PULSE Live post'}
                        </button>
                      </>
                    ) : (
                      <button type="button" className="pulse-live-start-button" onClick={() => void publishYouTubeLive()} disabled={liveBusy || !liveTitle.trim() || !liveYouTubeUrl.trim()}>
                        {liveBusy ? 'Publishing…' : 'Publish YouTube Live to PULSE'}
                      </button>
                    )}
                    <small>YouTube hosting has no PULSE API fee; internet data still costs money. Channel eligibility, embedding settings, streaming limits and YouTube terms apply.</small>
                  </div>
                </div>
              </section>

                      <>
                        <button type="button" className="pulse-live-start-button" onClick={() => void startLiveBroadcast()} disabled={liveBusy || !liveTitle.trim()}>
                          {liveBusy ? 'Connecting to Cloudflare Stream…' : 'Start live broadcast'}
                        </button>
                        <button type="button" className="pulse-live-cancel-preview" onClick={stopLivePreview} disabled={liveBusy}>Cancel preview</button>
                      </>
                    )}
                    <small>Requires a configured Cloudflare Stream subscription and server-side API token. Stream credentials never enter Firestore or browser storage.</small>
                  </div>
                </div>
              </section>
            ) : (
              <div className="pulse-create-studio-layout">
              <div className="pulse-create-editor-column">
              <div className="pulse-create-card">
                <div className="pulse-create-publisher-select">
                  <label>Publishing identity
                    <select
                      value={selectedPublisherOrganization?.id || 'personal'}
                      onChange={event => setSelectedPublisherOrganization(
                        myOrganizations.find(item => item.id === event.target.value) || null,
                      )}
                    >
                      <option value="personal">Personal account · {displayName}</option>
                      {myOrganizations.filter(item => ['owner', 'admin', 'editor'].includes(item.membershipRole || '')).map(item => (
                        <option key={item.id} value={item.id}>{item.name} · Organization</option>
                      ))}
                    </select>
                  </label>
                  {myOrganizations.length === 0 ? (
                    <button type="button" onClick={openOrganizationWorkspace}>Create an organization page</button>
                  ) : null}
                </div>
                <div className="pulse-create-author-row">
                  <Avatar
                    name={selectedPublisherOrganization?.name || displayName}
                    photoURL={selectedPublisherOrganization?.logoURL || profile?.photoURL}
                    small
                  />
                  <span>
                    <strong>{selectedPublisherOrganization?.name || displayName}</strong>
                    <small>{selectedPublisherOrganization ? `@${selectedPublisherOrganization.slug} · Organization page` : `@${profile?.username || 'your-pulse-account'} · Personal account`}</small>
                  </span>
                </div>
                <textarea
                  value={createCaption}
                  onChange={event => setCreateCaption(event.target.value)}
                  maxLength={2200}
                  placeholder={createMode === 'poll' ? 'Ask a question…' : createMode === 'event' ? 'Describe your event…' : 'What would you like to share?'}
                  rows={5}
                />
                <div className="pulse-create-tagging">
                  <label htmlFor="pulse-create-tag-query">Tag people <span>Optional · up to 10 members</span></label>
                  <div className="pulse-create-tag-entry">
                    <AtSign size={17} aria-hidden="true" />
                    <input
                      id="pulse-create-tag-query"
                      value={createTagQuery}
                      onChange={event => setCreateTagQuery(event.target.value.replace(/\s/g, ''))}
                      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void addCreateTag(); } }}
                      maxLength={31}
                      placeholder="Enter a PULSE username"
                      autoComplete="off"
                    />
                    <button type="button" disabled={!createTagQuery.trim() || createTagBusy || createTaggedMembers.length >= 10} onClick={() => void addCreateTag()}>
                      {createTagBusy ? 'Checking…' : 'Add'}
                    </button>
                  </div>
                  {createTaggedMembers.length > 0 && (
                    <div className="pulse-create-tag-list">
                      {createTaggedMembers.map(member => (
                        <span className="pulse-create-tag-chip" key={member.uid}>
                          @{member.username}
                          <button type="button" aria-label={'Remove ' + member.username} onClick={() => setCreateTaggedMembers(current => current.filter(item => item.uid !== member.uid))}>×</button>
                        </span>
                      ))}
                    </div>
                  )}
                  <small>Only discoverable member profiles can be tagged. Tagged members receive an Activity notification if their mention notifications are enabled.</small>
                </div>

                {createMode === 'post' && (
                  <div className="pulse-create-text-options">
                    <label>Text post style
                      <select value={createCardStyle} onChange={event => setCreateCardStyle(event.target.value as typeof createCardStyle)}>
                        <option value="default">Classic text</option>
                        <option value="gradient-blue">Spotlight blue</option>
                        <option value="community-alert">Community notice</option>
                        <option value="emerald-glow">Community green</option>
                      </select>
                    </label>
                    <label>Location tag <span>Optional</span>
                      <input value={createLocationTag} onChange={event => setCreateLocationTag(event.target.value)} maxLength={120} placeholder="e.g. Kazandani Primary School" />
                    </label>
                  </div>
                )}

                {createMode === 'poll' && (
                  <div className="pulse-create-fields">
                    <strong>Poll options</strong>
                    <div className="pulse-create-poll-options">
                      {pollOptions.map((option, index) => (
                        <input
                          key={index}
                          value={option}
                          maxLength={80}
                          placeholder={'Option ' + (index + 1)}
                          onChange={event => setPollOptions(current => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))}
                        />
                      ))}
                    </div>
                    <span className="pulse-create-hint">Add at least two different options. Members can vote and change their vote.</span>
                    <label className="pulse-create-poll-duration">
                      Poll closes after
                      <select value={pollDurationHours} onChange={event => setPollDurationHours(Number(event.target.value))}>
                        <option value={1}>1 hour</option><option value={24}>24 hours</option>
                        <option value={72}>3 days</option><option value={168}>7 days</option>
                      </select>
                    </label>
                  </div>
                )}

                {createMode === 'event' && (
                  <div className="pulse-create-fields">
                    <label>Event date and time
                      <input type="datetime-local" value={eventDate} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} onChange={event => setEventDate(event.target.value)} />
                    </label>
                    <label>Location
                      <input value={eventLocation} maxLength={120} placeholder="Venue, town or online link" onChange={event => setEventLocation(event.target.value)} />
                    </label>
                  </div>
                )}

                {(createMode === 'post' || createMode === 'story' || createMode === 'video') && (
                  <div className="pulse-create-media">
                    <label className="pulse-create-file">
                      {createMode === 'video' ? <Film size={18} /> : <Camera size={18} />}
                      {createMode === 'video' ? 'Choose vertical video' : createMode === 'post' ? 'Choose up to 10 photos' : 'Choose photo or video'}
                      <input
                        type="file"
                        multiple={createMode === 'post'}
                        accept={createMode === 'video' ? 'video/*' : createMode === 'post' ? 'image/*' : 'image/*,video/*'}
                        onChange={event => {
                          const selected = Array.from(event.target.files || []);
                          event.currentTarget.value = '';
                          if (createMode === 'post' && selected.length) {
                            if (selected.length > 10) { setError('Choose no more than 10 photos.'); return; }
                            if (selected.some(file => !isImageUpload(file))) { setError('Photo carousels accept images only.'); return; }
                            if (selected.some(file => file.size > 20 * 1024 * 1024)) { setError('Each photo must be 20 MB or smaller.'); return; }
                            setCreateImageFiles(selected);
                            setCreateFile(null);
                            setError('');
                          } else {
                            setCreateImageFiles([]);
                            setCreateFile(selected[0] || null);
                          }
                        }}
                      />
                    </label>
                    {createImageFiles.length > 0 && (
                      <div className="pulse-create-gallery-preview">
                        {createImageFiles.map((file, index) => (
                          <div className="pulse-create-gallery-thumb" key={file.name + file.size + index}>
                            <img src={createImagePreviews[index]} alt={`Selected photo ${index + 1}`} />
                            <span>{index + 1}</span>
                          </div>
                        ))}
                        <button type="button" onClick={() => setCreateImageFiles([])}>Remove all photos</button>
                      </div>
                    )}
                    {createFile && (
                      <div className="pulse-selected-file pulse-create-file-preview">
                        {createFilePreview && isImageUpload(createFile) && (
                          <img src={createFilePreview} alt="Selected upload preview" />
                        )}
                        {createFilePreview && isVideoUpload(createFile) && (
                          <video src={createFilePreview} controls playsInline preload="metadata" />
                        )}
                        <span>
                          <strong>{createFile.name}</strong>
                          <small>{(createFile.size / (1024 * 1024)).toFixed(1)} MB · Ready to publish</small>
                        </span>
                        <button type="button" onClick={() => setCreateFile(null)}>Remove</button>
                      </div>
                    )}
                    {createMode === 'story' && <span className="pulse-create-hint">Stories expire automatically after 24 hours.</span>}
                    {createMode === 'video' && <span className="pulse-create-hint">Choose a vertical video. Current upload limit: 100 MB.</span>}
                  </div>
                )}

                {createMode === 'post' && (
                  <div className="pulse-create-schedule">
                    <label className="pulse-temporary-toggle">
                      <input
                        type="checkbox"
                        checked={createScheduleEnabled}
                        onChange={event => setCreateScheduleEnabled(event.target.checked)}
                      />
                      Schedule this text post
                    </label>
                    {createScheduleEnabled && (
                      <label className="pulse-create-schedule-field">
                        Publish date and time
                        <input
                          type="datetime-local"
                          value={createScheduleAt}
                          min={new Date(Date.now() + 5 * 60 * 1000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                          onChange={event => setCreateScheduleAt(event.target.value)}
                        />
                        <small>Choose a time at least five minutes from now. Text posts and member tags are supported; the publisher checks every minute, so delivery may be slightly after the selected time.</small>
                      </label>
                    )}
                  </div>
                )}

                {createMode === 'post' && (
                  <label className="pulse-temporary-toggle">
                    <input type="checkbox" checked={createTemporary} onChange={event => setCreateTemporary(event.target.checked)} />
                    Make this a temporary 24-hour post
                  </label>
                )}

                {publishing && (
                  <div className="pulse-upload-progress">
                    <span>Publishing… {publishProgress}%</span>
                    <progress value={publishProgress} max="100" />
                  </div>
                )}
                <button
                  type="button"
                  className="pulse-publish-button"
                  disabled={publishing || ((createMode === 'poll' || createMode === 'event') ? !createCaption.trim() : (!createCaption.trim() && !createFile)) || (createMode === 'video' && !isVideoUpload(createFile)) || (createMode === 'poll' && pollOptions.filter(option => option.trim()).length < 2) || (createMode === 'event' && (!eventDate || !eventLocation.trim())) || (createScheduleEnabled && (createMode !== 'post' || !createCaption.trim() || !createScheduleAt || Boolean(createFile) || createImageFiles.length > 0 || createTemporary))}
                  onClick={() => void publishCurrentPost()}
                >
                  <PlusSquare size={18} /> {publishing ? 'Publishing…' : createScheduleEnabled ? 'Schedule post' : createMode === 'poll' ? 'Publish poll' : createMode === 'event' ? 'Publish event' : createMode === 'story' ? 'Share story' : createMode === 'video' ? 'Publish video' : 'Publish to Explore'}
                </button>
                <span className="pulse-create-hint">Your unfinished text, poll and event details sync to your private PULSE cloud draft.</span>
              </div>
              </div>
              <aside className="pulse-create-preview-column" aria-label="Post preview and creator tools">
                <section className="pulse-create-preview-panel">
                  <div className="pulse-create-panel-heading"><span>LIVE PREVIEW</span><span className="pulse-create-preview-dot" /> Preview</div>
                  <div className="pulse-create-preview-post">
                    <div className="pulse-create-preview-author">
                      <Avatar name={selectedPublisherOrganization?.name || displayName} photoURL={selectedPublisherOrganization?.logoURL || profile?.photoURL} small />
                      <span><strong>{selectedPublisherOrganization?.name || displayName}</strong><small>@{selectedPublisherOrganization?.slug || profile?.username || 'your-pulse-account'} · Just now</small></span>
                    </div>
                    <p className="pulse-create-preview-caption">{createCaption.trim() || 'Your caption will appear here as you write.'}</p>
                    {createImagePreviews.length > 0 && (
                      <div className="pulse-create-preview-gallery">
                        {createImagePreviews.slice(0, 4).map((src, index) => <img key={src + index} src={src} alt={`Preview image ${index + 1}`} />)}
                        {createImagePreviews.length > 4 && <span>+{createImagePreviews.length - 4}</span>}
                      </div>
                    )}
                    {createFilePreview && isImageUpload(createFile) && <img className="pulse-create-preview-media" src={createFilePreview} alt="Post image preview" />}
                    {createFilePreview && isVideoUpload(createFile) && <video className="pulse-create-preview-media" src={createFilePreview} controls playsInline preload="metadata" />}
                    {createMode === 'poll' && <div className="pulse-create-preview-poll">{pollOptions.filter(option => option.trim()).map((option, index) => <span key={index}>{option}</span>)}</div>}
                    {createMode === 'event' && <div className="pulse-create-preview-meta"><CalendarDays size={14} /> {eventDate ? new Date(eventDate).toLocaleString() : 'Event date'} · {eventLocation || 'Event location'}</div>}
                    {createLocationTag.trim() && <div className="pulse-create-preview-meta"><MapPin size={14} /> {createLocationTag}</div>}
                  </div>
                  <p className="pulse-create-preview-note">This is an approximate preview. Final placement may vary by device and feed format.</p>
                </section>
                <section className="pulse-create-music-panel">
                  <div className="pulse-create-music-icon"><Music2 size={20} /></div>
                  <div>
                    <strong>Pulse Music</strong>
                    <p>Discover sounds, build playlists and add licensed music to your creations.</p>
                  </div>
                  <span className="pulse-create-coming-soon">In development · Stage 2</span>
                </section>
                <section className="pulse-create-tips-panel">
                  <strong>Make it engaging</strong>
                  <ul><li>Lead with the moment that matters.</li><li>Use clear photos and vertical video.</li><li>Add context so your community can join in.</li></ul>
                </section>
              </aside>
              </div>
            )}
            {scheduledPosts.some(item => item.status === 'scheduled') && (
                <section className="pulse-scheduled-posts" aria-label="Scheduled posts">
                  <div className="pulse-create-panel-heading">UPCOMING POSTS</div>
                  {scheduledPosts.filter(item => item.status === 'scheduled').map(item => (
                    <div className="pulse-scheduled-post-row" key={item.id}>
                      <div>
                        <strong>{item.caption}</strong>
                        <small>{item.scheduleAt?.toDate ? item.scheduleAt.toDate().toLocaleString() : 'Scheduled'}</small>
                      </div>
                      <button type="button" onClick={() => {
                        if (!user) return;
                        void cancelScheduledPost(user.uid, item.id).catch(error => setPublishError(error instanceof Error ? error.message : 'This scheduled post could not be cancelled.'));
                      }}>Cancel</button>
                    </div>
                  ))}
                </section>
              )}
          </section>
        )}

        {activeTab === 'Explore' && (
          <section
            className="pulse-standard-page pulse-explore-page"
            onTouchStart={handleExploreTouchStart}
            onTouchEnd={handleExploreTouchEnd}
          >
            <header className={`pulse-explore-heading ${exploreHeaderHidden ? "is-hidden" : ""}`}>
              <div>
                <h1>Explore</h1>
              </div>
              <div className="pulse-explore-heading-actions">
                <span className="pulse-explore-heading-note">What’s happening</span>
                <button type="button" className="pulse-explore-search-trigger"
                  aria-label="Search Explore" aria-expanded={exploreSearchOpen}
                  onClick={() => setExploreSearchOpen(value => !value)}><Search size={18} /></button>
              </div>
            </header>

            {exploreSearchOpen && (
              <div className="pulse-explore-search-overlay" role="dialog" aria-modal="true" aria-label="Search Explore">
                <div className="pulse-explore-search-sheet">
                  <div className="pulse-explore-search-sheet-heading">
                    <strong>Search Explore</strong>
                    <button type="button" aria-label="Close search" onClick={() => { setExploreSearchOpen(false); setExploreSearchQuery(''); }}><X size={21} /></button>
                  </div>
                  <label className="pulse-explore-search-field">
                    <Search size={18} aria-hidden="true" />
                    <input autoFocus value={exploreSearchQuery}
                      onChange={event => setExploreSearchQuery(event.target.value)}
                      placeholder="Search people, posts or hashtags" />
                    {exploreSearchQuery && <button type="button" aria-label="Clear search" onClick={() => setExploreSearchQuery('')}><X size={16} /></button>}
                  </label>
                  {!exploreSearchQuery.trim() && exploreTrendingTopics.length > 0 && (
                    <section className="pulse-explore-search-section">
                      <h3>Trending in Explore</h3>
                      {exploreTrendingTopics.map(([tag, count]) => (
                        <button type="button" className="pulse-explore-search-result" key={tag} onClick={() => setExploreSearchQuery(tag)}>
                          <span><strong>{tag}</strong><small>{count} post{count === 1 ? '' : 's'} mention this topic</small></span><ChevronRight size={17} />
                        </button>
                      ))}
                    </section>
                  )}
                  {exploreSearchQuery.trim() && (
                    <>
                      <section className="pulse-explore-search-section">
                        <h3>People</h3>
                        {exploreSearchPeople.length ? exploreSearchPeople.map(person => (
                          <button type="button" className="pulse-explore-search-result" key={person.uid}
                            onClick={() => { setExploreSearchOpen(false); setExploreSearchQuery(''); openMemberProfile(person); }}>
                            <span className="pulse-explore-search-person">
                              <Avatar name={person.displayName} photoURL={person.photoURL} small />
                              <span><strong>{person.displayName}</strong><small>@{person.username}</small></span>
                            </span><ChevronRight size={17} />
                          </button>
                        )) : <p className="pulse-explore-search-empty">No matching people found.</p>}
                      </section>
                      <section className="pulse-explore-search-section">
                        <h3>Posts</h3>
                        {exploreDisplayPosts.length ? exploreDisplayPosts.slice(0, 12).map(post => (
                          <button type="button" className="pulse-explore-search-result" key={post.id}
                            onClick={() => {
                              setExploreSearchOpen(false); setExploreFeed('For You'); setExploreType('All');
                              window.setTimeout(() => document.getElementById('pulse-post-' + post.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
                            }}>
                            <span><strong>{post.authorName || 'PULSE member'}</strong><small>{post.caption.slice(0, 110) || 'Shared a post'}</small></span><ChevronRight size={17} />
                          </button>
                        )) : <p className="pulse-explore-search-empty">No matching posts found.</p>}
                      </section>
                    </>
                  )}
                </div>
              </div>
            )}

            <StoriesMomentsRail
              currentUid={user.uid}
              currentName={displayName}
              currentPhotoURL={profile?.photoURL}
              noteEditorOpen={pulseNoteEditorOpen}
              onNoteEditorOpenChange={setPulseNoteEditorOpen}
              stories={chatMomentGroups}
              notes={pulseNotes}
              viewedStoryIds={viewedStoryIds}
              onOpenStories={openStoryGroup}
              onCreateStory={() => { setCreateMode('story'); navigateMainTab('Create'); }}
              onSaveNote={text => savePulseNote(user.uid, text)}
              onDeleteNote={() => deletePulseNote(user.uid)}
              onReplyToNote={uid => {
                const person = relationshipProfiles[uid] || peopleByUid.get(uid) || conversationProfiles[uid];
                if (person && uid !== user.uid) void openMessage(person);
              }}
            />

            <div className={`pulse-explore-controls ${exploreHeaderHidden ? "is-hidden" : ""}`} aria-label="Explore feeds">
              <div className={`pulse-explore-feed-tabs ${exploreHeaderHidden ? "is-hidden" : ""}`} role="tablist" aria-label="Choose feed">
                {(['For You', 'Following', 'Friends'] as const).map(feed => (
                  <button key={feed} type="button" role="tab" aria-selected={exploreFeed === feed}
                    className={exploreFeed === feed ? 'is-active' : ''}
                    onClick={() => setExploreFeed(feed)}>{feed}</button>
                ))}
                <button type="button" className="pulse-explore-tab-refresh" aria-label="Refresh Explore"
                  title="Refresh feed" disabled={exploreRefreshing} onClick={() => void refreshExploreFeed()}>
                  <RefreshCw size={17} className={exploreRefreshing ? 'is-refreshing' : ''} />
                </button>
                <button type="button" className="pulse-explore-tab-search" aria-label="Search Explore"
                  onClick={() => setExploreSearchOpen(true)}><Search size={18} /></button>
              </div>
              <div className="pulse-explore-type-tabs" aria-label="Filter content">
                {(['All', 'Posts', 'Photos', 'Videos'] as const).map(type => (
                  <button key={type} type="button" aria-pressed={exploreType === type}
                    className={exploreType === type ? 'is-active' : ''}
                    onClick={() => setExploreType(type)}>{type}</button>
                ))}
              </div>
              {!exploreSearchQuery && exploreTrendingTopics.length > 0 && (
                <div className="pulse-explore-trending" aria-label="Trending hashtags from recent posts">
                  <span>Trending</span>
                  {exploreTrendingTopics.map(([tag, count]) => (
                    <button key={tag} type="button" onClick={() => {
                      setExploreSearchOpen(true); setExploreSearchQuery(tag);
                      setExploreFeed('For You'); setExploreType('All');
                    }}>{tag}<small>{count}</small></button>
                  ))}
                </div>
              )}
              {exploreRefreshing && (
                <div className="pulse-explore-pull-indicator" role="status" aria-live="polite">
                  <span className="pulse-explore-pull-spinner" /> Updating your feed
                </div>
              )}
            </div>

            <div className="pulse-explore-scroll">
            {exploreType === 'Videos' ? (
              <ShortVideoFeed
                posts={exploreDisplayPosts}
                currentUid={user.uid}
                currentName={displayName}
                currentUsername={profile?.username || 'member'}
                followingUids={followingUids}
                people={people}
                ownProfile={profile}
                onFollow={uid => {
                  const target = people.find(person => person.uid === uid);
                  if (target) void toggleFollow(target);
                }}
                onOpenProfile={openMemberProfile}
              />
            ) : (
              <>

            <div className="pulse-post-feed">
              {!postsLoaded && Array.from({ length: 3 }, (_, index) => (
                <div className="pulse-explore-skeleton" key={index} aria-hidden="true">
                  <span className="pulse-explore-skeleton-avatar" />
                  <div><span /><span /><span /></div>
                </div>
              ))}
              {exploreDisplayPosts.map((post, postIndex) => {
                const author = post.ownerUid === user.uid ? profile : peopleByUid.get(post.ownerUid);
                const showInlinePeople = postIndex === 3 && exploreFeed === 'For You' && !exploreSearchQuery;
                const inlinePeople = suggestedPeople.slice(0, 3);
                return (
                  <Fragment key={post.id}>
                  <PulsePostCard
                    key={post.id}
                    post={post}
                    uid={user.uid}
                    viewerName={displayName}
                    viewerUsername={profile?.username || 'member'}
                    author={author}
                    avatar={<Avatar name={post.authorName || 'PULSE member'} photoURL={post.authorPhotoURL} small />}
                    following={Boolean(author && followingUids.includes(author.uid))}
                    onOpenAuthor={() => { if (author) openMemberProfile(author); }}
                    onFollow={() => { if (author) void toggleFollow(author); }}
                    onOpenDetail={() => setSelectedExplorePost(post)}
                    onOpenImage={(url, items, index) => setViewingPostImage({ url, caption: post.caption, items, index })}
                    onHashtag={tag => { setExploreSearchOpen(true); setExploreSearchQuery(tag); setExploreFeed('For You'); setExploreType('All'); }}
                    onMention={username => {
                      const mentioned = people.find(person => person.username.toLowerCase() === username.toLowerCase());
                      if (mentioned) openMemberProfile(mentioned);
                      else { setExploreSearchOpen(true); setExploreSearchQuery('@' + username); }
                    }}
                    onSwipeDM={() => { if (author && author.uid !== user.uid) void openMessage(author); }}
                  />
                  {showInlinePeople && inlinePeople.length > 0 && (
                    <section className="pulse-inline-people" aria-label="People to follow">
                      <div className="pulse-inline-people-heading">
                        <div><strong>People you may know</strong><span>Discover more people on PULSE</span></div>
                        <button type="button" aria-label="Refresh people suggestions" onClick={() => setPeopleSuggestionRefresh(value => value + 1)}><RefreshCw size={14} /></button>
                        <button type="button" onClick={() => { setActivitySection('Discover'); setDiscoverKind('People'); navigateMainTab('Activity'); }}>See all</button>
                      </div>
                      <div className="pulse-inline-people-list">
                        {inlinePeople.map(person => (
                          <div className="pulse-inline-person" key={person.uid}>
                            <button type="button" className="pulse-inline-person-profile" onClick={() => openMemberProfile(person)}>
                              <Avatar name={person.displayName} photoURL={person.photoURL} small />
                              <span><strong>{person.displayName}</strong><small>@{person.username || 'member'}</small></span>
                            </button>
                            <button type="button" className="pulse-inline-person-follow" onClick={() => void toggleFollow(person)}>Follow</button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                  </Fragment>
                );
              })}
              {exploreDisplayPosts.length === 0 && postsLoaded && (
                <div className={`pulse-post-empty ${exploreFeed === 'Following' && !exploreSearchQuery ? 'pulse-following-empty' : ''}`}>
                  <strong>{exploreSearchQuery ? 'No matching posts' : exploreFeed === 'Following' ? 'Nothing new from your circle yet' : exploreFeed === 'Friends' ? 'You’re caught up with your friends' : 'You’re all caught up'}</strong>
                  <span>{exploreSearchQuery ? 'Try another name, phrase or hashtag.' : exploreFeed === 'Following' ? 'New posts from people you follow will appear here. Discover a few more accounts while you wait.' : exploreFeed === 'Friends' ? 'When your friends share something new, it will appear here.' : 'New posts from your community will appear here as they are shared.'}</span>
                  {exploreFeed === 'Following' && !exploreSearchQuery && (
                    <div className="pulse-following-empty-discovery">
                      <strong>People to discover</strong>
                      {people.filter(person => person.uid !== user.uid && !followingUids.includes(person.uid)).slice(0, 3).map(person => (
                        <div className="pulse-following-suggestion" key={person.uid}>
                          <button type="button" className="pulse-following-suggestion-profile" onClick={() => openMemberProfile(person)}>
                            <Avatar name={person.displayName} photoURL={person.photoURL} small />
                            <span><b>{person.displayName}</b><small>@{person.username || 'member'}</small></span>
                          </button>
                          <button type="button" className="pulse-discovery-follow" onClick={() => void toggleFollow(person)}>Follow</button>
                        </div>
                      ))}
                      {suggestedPeople.length === 0 && (
                        <button type="button" className="pulse-following-search" onClick={() => setExploreSearchOpen(true)}>Search people on PULSE</button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            {exploreShowTop && <button type="button" className="pulse-explore-back-top" onClick={() => {
              document.querySelector('.pulse-content-explore')?.scrollTo({ top: 0, behavior: 'smooth' });
            }} aria-label="Back to top"><ArrowUpRight size={18} /></button>}

              </>
            )}

            {selectedExplorePost && (
              <div className="pulse-post-detail-overlay" role="dialog" aria-modal="true" aria-label="Post conversation">
                <section className="pulse-post-detail">
                  <header className="pulse-post-detail-header">
                    <button type="button" onClick={() => { setSelectedExplorePost(null); setShowSelectedPostQuotes(false); }} aria-label="Back to Explore"><ArrowLeft size={21} /></button>
                    <strong>Post</strong>
                    <button type="button" className="pulse-post-detail-options" onClick={() => setShowPostOptions(true)} aria-label="Post options" aria-expanded={showPostOptions}><MoreVertical size={19} /></button>
                  </header>
                  <div className="pulse-post-detail-scroll">
                    <article className="pulse-post-detail-original">
                      <div className="pulse-post-detail-author">
                        <Avatar name={selectedExplorePost.authorName || 'PULSE member'} photoURL={selectedExplorePost.authorPhotoURL} />
                        <div><strong>{selectedExplorePost.authorName || 'PULSE member'}</strong><span>@{selectedExplorePost.authorUsername || 'member'}</span></div>
                        {selectedExplorePost.ownerUid !== user.uid && !followingUids.includes(selectedExplorePost.ownerUid) && (
                          <button type="button" className="pulse-post-follow" onClick={() => {
                            const target = peopleByUid.get(selectedExplorePost.ownerUid);
                            if (target) void toggleFollow(target);
                          }}>Follow</button>
                        )}
                      </div>
                      {selectedExplorePost.locationTag && <div className="pulse-post-location-tag"><MapPin size={13} /> {selectedExplorePost.locationTag}</div>}
                      <div className={'pulse-post-detail-text-card pulse-text-card-' + (selectedExplorePost.cardStyle || 'default')}>
                        <p className="pulse-post-detail-caption"><PostRichText text={selectedExplorePost.caption} /></p>
                      </div>
                      {selectedExplorePost.postType === 'image' && selectedExplorePost.mediaURL && <img className="pulse-post-detail-media" src={selectedExplorePost.mediaURL} alt={selectedExplorePost.caption || 'Post image'} />}
                      {selectedExplorePost.postType === 'video' && selectedExplorePost.mediaURL && <video className="pulse-post-detail-media" src={selectedExplorePost.mediaURL} controls playsInline />}
                      {(selectedExplorePost.postType === 'poll' || selectedExplorePost.postType === 'event') && (
                        <PostInteractiveContent postId={selectedExplorePost.id} uid={user.uid} postType={selectedExplorePost.postType}
                          pollOptions={selectedExplorePost.pollOptions} pollEndsAt={selectedExplorePost.pollEndsAt}
                          eventDate={selectedExplorePost.eventDate} eventLocation={selectedExplorePost.eventLocation} />
                      )}
                      <div className="pulse-post-detail-meta">{timestampLabel(selectedExplorePost.createdAt) || 'Recently'} · {new Date(timestampMillis(selectedExplorePost.createdAt) || Date.now()).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'2-digit'})}</div>
                      <PostActions postId={selectedExplorePost.id} uid={user.uid} ownerUid={selectedExplorePost.ownerUid}
                        authorName={displayName} authorUsername={profile?.username || 'member'}
                        postAuthorName={selectedExplorePost.authorName} postAuthorUsername={selectedExplorePost.authorUsername}
                        postCaption={selectedExplorePost.caption} authorPhotoURL={profile?.photoURL} profiles={peopleByUid} focusCommentId={selectedActivityCommentId ?? undefined} onWhisper={comment => { const target = peopleByUid.get(comment.authorUid); if (target && target.uid !== user.uid) void openMessage(target); }} onViewQuotes={() => setShowSelectedPostQuotes(value => !value)} detailMode
                        onSwipeDM={() => { const target = peopleByUid.get(selectedExplorePost.ownerUid); if (target && target.uid !== user.uid) void openMessage(target); }} />
                    </article>
                    {showSelectedPostQuotes && (
                      <div className="pulse-post-detail-quotes">
                        {activePosts.filter(item => item.quotedPostId === selectedExplorePost.id).map(quote => (
                          <article key={quote.id}><strong>{quote.authorName || 'PULSE member'} · @{quote.authorUsername || 'member'}</strong><p>{quote.caption || 'Quoted this post'}</p></article>
                        ))}
                        {activePosts.every(item => item.quotedPostId !== selectedExplorePost.id) && <p>No quote posts yet.</p>}
                      </div>
                    )}
                  </div>
                </section>
                {showPostOptions && selectedExplorePost && createPortal(
                  <div className="pulse-post-options-backdrop" role="presentation" onClick={() => setShowPostOptions(false)}>
                    <section className="pulse-post-options-sheet" role="dialog" aria-modal="true" aria-label="Post options" onClick={event => event.stopPropagation()}>
                      <div className="pulse-post-options-handle" />
                      <div className="pulse-post-options-heading"><strong>Post options</strong><button type="button" onClick={() => setShowPostOptions(false)} aria-label="Close options"><X size={19} /></button></div>
                      {selectedExplorePost.ownerUid === user.uid ? (
                        <>
                          <button type="button" onClick={() => { window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Pin to profile is not available yet.' })); setShowPostOptions(false); }}><Pin size={18} /> Pin to your profile <small>Coming soon</small></button>
                          <button type="button" disabled><SquarePen size={18} /> Edit post <small>Coming soon</small></button>
                          <button type="button" disabled><UsersRound size={18} /> Change who can reply <small>Coming soon</small></button>
                          <button type="button" onClick={() => { window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Post insights are not available yet.' })); setShowPostOptions(false); }}><ChartNoAxesColumn size={18} /> View post insights <small>Coming soon</small></button>
                          <button type="button" className="is-danger" onClick={() => void deleteSelectedPost()}><Trash2 size={18} /> Delete post</button>
                        </>
                      ) : (
                        <>
                          <button type="button" onClick={() => { const target = peopleByUid.get(selectedExplorePost.ownerUid); if (target) void toggleFollow(target); setShowPostOptions(false); }}><UserPlus size={18} /> {followingUids.includes(selectedExplorePost.ownerUid) ? 'Unfollow' : 'Follow'} @{selectedExplorePost.authorUsername || 'member'}</button>
                          <button type="button" onClick={() => { const target = peopleByUid.get(selectedExplorePost.ownerUid); if (target) void openMessage(target); else window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'This member is not available for messaging.' })); setShowPostOptions(false); }}><Send size={18} /> Send via Direct Message</button>
                          <button type="button" onClick={() => void copySelectedPostLink()}><Copy size={18} /> Copy link to post</button>
                          <button type="button" disabled><Bell size={18} /> Mute @{selectedExplorePost.authorUsername || 'member'} <small>Coming soon</small></button>
                          <button type="button" disabled className="is-danger"><ShieldCheck size={18} /> Block member <small>Coming soon</small></button>
                          <button type="button" disabled className="is-danger"><Flag size={18} /> Report post <small>Coming soon</small></button>
                        </>
                      )}
                    </section>
                  </div>, document.body
                )}
              </div>
            )}
            </div>
          </section>
        )}

        {activeTab === 'Activity' && (
          <section className="pulse-standard-page pulse-activity-page">
            <div className="pulse-activity-sticky-header">
              <div className="pulse-activity-topbar">
                <h1>Activity</h1>
                {unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    className="pulse-mark-read pulse-mark-read-top"
                    disabled={notificationBusy}
                    onClick={markAllActivityRead}
                  >
                    <CheckCheck size={15} /> Mark all read
                  </button>
                )}
              </div>
              <div className="pulse-activity-sections" role="tablist" aria-label="Activity sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activitySection === 'Notifications'}
                  className={activitySection === 'Notifications' ? 'active' : ''}
                  onClick={() => setActivitySection('Notifications')}
                >
                  <Bell size={17} /> Notifications
                  {unreadNotificationCount > 0 && <span>{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activitySection === 'Discover'}
                  className={activitySection === 'Discover' ? 'active' : ''}
                  onClick={() => setActivitySection('Discover')}
                >
                  <UsersRound size={17} /> Discover
                </button>
              </div>
            </div>

            {notificationPermission !== 'granted' &&
              notificationPermission !== 'unsupported' &&
              !notificationReminderDismissed && (
                <div className="pulse-notification-permission" role="status">
                  <div className="pulse-notification-permission-copy">
                    <strong>Stay in the loop</strong>
                    <p>
                      {notificationPermission === 'denied'
                        ? 'Notifications are blocked for PULSE. Change this site’s notification permission in your browser settings, then return here.'
                        : 'Get browser alerts for activity on PULSE. You can change this permission later in your browser settings.'}
                    </p>
                  </div>
                  <div className="pulse-notification-permission-actions">
                    {notificationPermission === 'default' && (
                      <button type="button" className="pulse-profile-action primary" onClick={() => void enableBrowserNotifications()}>
                        <Bell size={15} /> Enable notifications
                      </button>
                    )}
                    <button type="button" className="pulse-notification-dismiss" onClick={() => setNotificationReminderDismissed(true)}>
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

            {activitySection === 'Notifications' ? (
              <>
                {onlineMutualPeople.length > 0 && (
                  <div className="pulse-online-notification-strip">
                    <span className="pulse-online-live-dot" />
                    <span><strong>{onlineMutualPeople[0].displayName}</strong>{onlineMutualPeople.length > 1 ? ` and ${onlineMutualPeople.length - 1} more` : ''} online now</span>
                    <button type="button" onClick={() => void openMessage(onlineMutualPeople[0])} disabled={blockedUids.includes(onlineMutualPeople[0].uid)}>Say hi</button>
                  </div>
                )}
                <div className="pulse-notification-toolbar">
                  <div className="pulse-notification-filters" aria-label="Filter notifications">
                    {(['All', 'Unread', 'Likes', 'Comments', 'Replies', 'Comment likes', 'Reposts', 'Follows', 'Mentions'] as const).map(filter => (
                      <button
                        type="button"
                        key={filter}
                        className={notificationFilter === filter ? 'active' : ''}
                        aria-pressed={notificationFilter === filter}
                        onClick={() => setNotificationFilter(filter)}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleNotifications.length > 0 ? (
                  <div className="pulse-notification-list">
                    {(['New', 'Today', 'This Week', 'Earlier'] as const).map(group => {
                      const groupItems = visibleNotifications.filter(notification => notificationTimeGroup(notification) === group);
                      if (groupItems.length === 0) return null;
                      return (
                        <section className="pulse-notification-group" key={group}>
                          <h2>{group}</h2>
                          {groupItems.map(notification => {
                            const actor = peopleByUid.get(notification.actorUid);
                            const isUnread = notification.readAt == null;
                            const relatedPost = notification.postId
                              ? activePosts.find(post => post.id === notification.postId)
                              : undefined;
                            const message = notification.type === 'follow'
                              ? 'started following you'
                              : notification.type === 'like'
                                ? 'liked your post'
                                : notification.type === 'comment'
                                  ? 'commented on your post'
                                  : notification.type === 'reply'
                                    ? 'replied to your comment'
                                    : notification.type === 'comment_like'
                                      ? 'liked your comment'
                                      : notification.type === 'mention'
                                        ? 'mentioned you'
                                        : 'reposted your post';
                            const typeIcon = notification.type === 'follow'
                              ? <UserPlus size={13} />
                              : notification.type === 'like' || notification.type === 'comment_like'
                                ? <Heart size={13} />
                                : notification.type === 'repost'
                                  ? <Repeat2 size={13} />
                                  : notification.type === 'mention'
                                    ? <AtSign size={13} />
                                    : <MessageCircle size={13} />;
                            const followingActor = Boolean(actor && followingUids.includes(actor.uid));
                            return (
                              <article className={`pulse-notification-item${isUnread ? ' unread' : ''}`} key={notification.id}>
                                <button
                                  type="button"
                                  className="pulse-notification-main"
                                  onClick={() => void openActivityNotification(notification)}
                                >
                                  <span className="pulse-notification-avatar-wrap">
                                    {actor
                                      ? <Avatar name={actor.displayName} photoURL={actor.photoURL} />
                                      : <span className="pulse-notification-avatar"><Bell size={19} /></span>}
                                    <span className={`pulse-notification-type-badge ${notification.type}`}>{typeIcon}</span>
                                  </span>
                                  <span className="pulse-notification-copy">
                                    <span className="pulse-notification-sentence">
                                      <strong>{actor?.displayName || 'A PULSE member'}</strong>
                                      <span>{message}</span>
                                      <small>· {notificationTimeAgo(notification.createdAt)}</small>
                                    </span>
                                    {notification.previewText && (
                                      <span className="pulse-notification-quote">{notification.previewText.slice(0, 76)}{notification.previewText.length > 76 ? '…' : ''}</span>
                                    )}
                                  </span>
                                  {relatedPost?.mediaURL ? (
                                    <span className="pulse-notification-preview"><img src={relatedPost.mediaURL} alt="" /></span>
                                  ) : relatedPost?.caption && notification.postId ? (
                                    <span className="pulse-notification-preview pulse-notification-preview-text">{relatedPost.caption.slice(0, 24)}</span>
                                  ) : null}
                                </button>
                                {notification.type === 'follow' && actor && (
                                  followingActor ? (
                                    <button type="button" className="pulse-notification-action" onClick={() => void openMessage(actor)}>
                                      <Send size={13} /> Message
                                    </button>
                                  ) : (
                                    <button type="button" className="pulse-notification-action primary" onClick={() => void toggleFollow(actor)}>
                                      Follow back
                                    </button>
                                  )
                                )}
                                {isUnread && <span className="pulse-notification-unread-dot" aria-label="Unread" />}
                              </article>
                            );
                          })}
                        </section>
                      );
                    })}
                    {hasMoreNotifications && (
                      <div className="pulse-notification-load-older">
                        <button type="button" onClick={() => void loadOlderActivityNotifications()} disabled={loadingOlderNotifications}>
                          {loadingOlderNotifications ? 'Loading…' : 'Load older notifications'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pulse-empty-card pulse-activity-empty">
                    {hasMoreNotifications && (
                      <button type="button" className="pulse-notification-load-older-inline" onClick={() => void loadOlderActivityNotifications()} disabled={loadingOlderNotifications}>
                        {loadingOlderNotifications ? 'Loading older notifications…' : 'Load older notifications'}
                      </button>
                    )}
                    {notificationFilter === 'All' || notificationFilter === 'Unread' ? <Bell size={30} /> :
                      notificationFilter === 'Likes' || notificationFilter === 'Comment likes' ? <Heart size={30} /> :
                      notificationFilter === 'Comments' ? <MessageSquare size={30} /> :
                      notificationFilter === 'Replies' ? <Reply size={30} /> :
                      notificationFilter === 'Follows' ? <UserPlus size={30} /> :
                      notificationFilter === 'Reposts' ? <Repeat2 size={30} /> :
                      <AtSign size={30} />}
                    <h2>{notificationFilter === 'All' ? 'You’re all caught up' : `No ${notificationFilter.toLowerCase()} yet`}</h2>
                    <p>{notificationFilter === 'All'
                      ? 'Likes, comments, replies, follows and other genuine interactions will appear here in real time.'
                      : notificationFilter === 'Follows'
                        ? 'When someone follows you, their activity will appear here.'
                        : `${notificationFilter} notifications will appear here when someone interacts with you.`}</p>
                  </div>
                )}
              </>
            ) : (
              <section className="pulse-discover-hub">
                <div className="pulse-discover-kind-tabs" role="tablist" aria-label="Discover categories">
                  <button type="button" role="tab" aria-selected={discoverKind === 'People'} className={discoverKind === 'People' ? 'active' : ''} onClick={() => { setDiscoverKind('People'); setSelectedOrganization(null); setOrganizationWorkspaceOpen(false); }}>People</button>
                  <button type="button" role="tab" aria-selected={discoverKind === 'Organizations'} className={discoverKind === 'Organizations' ? 'active' : ''} onClick={() => { setDiscoverKind('Organizations'); setDiscoverSearch(''); }}>Organizations & news</button>
                </div>
                {discoverKind === 'People' ? (
              <div className="pulse-discover-panel">
                <div className="pulse-discover-intro">
                  <div><h2>Discover</h2><p>Find people to connect with across your PULSE community.</p></div>
                  <span>{people.length} members</span>
                </div>
                <label className="pulse-discover-search">
                  <Search size={17} />
                  <input
                    type="search"
                    value={discoverSearch}
                    onChange={event => setDiscoverSearch(event.target.value)}
                    placeholder="Search members by name or @handle..."
                    aria-label="Search PULSE members"
                  />
                  {discoverSearch && <button type="button" onClick={() => setDiscoverSearch('')} aria-label="Clear search"><X size={16} /></button>}
                </label>
                {onlineMutualPeople.length > 0 && (
                  <section className="pulse-online-strip" aria-label="Mutual connections online">
                    <div className="pulse-online-strip-heading"><strong>Active now</strong><span>Mutual connections online</span></div>
                    <div className="pulse-online-strip-people">
                      {onlineMutualPeople.map(person => (
                        <button type="button" key={person.uid} onClick={() => void openMessage(person)} disabled={blockedUids.includes(person.uid)}>
                          <span className="pulse-online-avatar"><Avatar name={person.displayName} photoURL={person.photoURL} small /><i /></span>
                          <small>{person.displayName.split(' ')[0]}</small>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                <section className="pulse-discover-directory-section">
                  <div className="pulse-discover-section-heading">
                    <div>
                      <h3>{discoverSearch.trim() ? 'Search results' : 'People to discover'}</h3>
                      <p>{discoverSearch.trim() ? 'Members matching your search.' : 'Find people, creators and community members on PULSE.'}</p>
                    </div>
                    <span>{discoverResults.length}{discoverSearch.trim() ? ' matches' : ' shown'} · {people.length} loaded</span>
                  </div>
                  {discoverResults.length > 0 ? (
                    <div className="pulse-discover-card-grid">
                      {discoverResults.map(person => {
                        const isFollowing = followingUids.includes(person.uid);
                        const followsYou = followerUids.includes(person.uid);
                        const isNew = newOnPulse.some(member => member.uid === person.uid);
                        const cover = person.bannerURL || person.coverPhotoURL;
                        return (
                          <article className="pulse-discover-card" key={person.uid}>
                            <button type="button" className="pulse-discover-card-cover" onClick={() => openMemberProfile(person)} aria-label={`View ${person.displayName}'s profile`}>
                              {cover ? <img src={cover} alt="" loading="lazy" /> : <span />}
                            </button>
                            <button type="button" className="pulse-discover-card-identity" onClick={() => openMemberProfile(person)}>
                              <span className="pulse-discover-card-avatar"><Avatar name={person.displayName} photoURL={person.photoURL} /></span>
                              <strong>{person.displayName}</strong>
                              <small>@{person.username}</small>
                            </button>
                            <div className="pulse-discover-card-context">
                              {followsYou ? <span className="is-following-you">Follows you</span> : isNew ? <span>New on PULSE</span> : <span>On PULSE</span>}
                            </div>
                            {person.bio && <p className="pulse-discover-card-bio">{person.bio}</p>}
                            <div className="pulse-discover-card-actions">
                              <button type="button" className={`pulse-profile-action${isFollowing ? '' : ' primary'}`} onClick={() => void toggleFollow(person)}>
                                {isFollowing ? 'Following' : followsYou ? 'Follow back' : 'Follow'}
                              </button>
                              {isNew && (
                                <button type="button" className="pulse-discover-wave" onClick={() => void sendWave(person)} disabled={wavedUids.includes(person.uid) || blockedUids.includes(person.uid)} aria-label={`Wave at ${person.displayName}`}>
                                  {wavedUids.includes(person.uid) ? '✓' : '👋'}
                                </button>
                              )}
                              <button type="button" className="pulse-discover-message" onClick={() => void openMessage(person)} disabled={blockedUids.includes(person.uid)} aria-label={`Message ${person.displayName}`}>
                                <Send size={15} />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : discoverSearch.trim() ? (
                    <p className="pulse-discover-no-results">{hasMoreDiscoverPeople
                      ? 'No match in the members loaded so far. Load more members to search further.'
                      : 'No members match “' + discoverSearch.trim() + '”. Try another name or handle.'}</p>
                  ) : null}
                  {hasMoreDiscoverPeople && (
                    <div className="pulse-notification-load-older">
                      <button type="button" onClick={() => void loadMoreDiscoverPeople()} disabled={loadingDiscoverPeople}>
                        {loadingDiscoverPeople ? 'Loading members…' : 'Load more members'}
                      </button>
                    </div>
                  )}
                </section>
              </div>
                ) : organizationWorkspaceOpen ? (
                  <OrganizationWorkspace
                    uid={user.uid}
                    onBack={() => setOrganizationWorkspaceOpen(false)}
                    onSelect={organization => { setSelectedOrganization(organization); setOrganizationWorkspaceOpen(false); }}
                    onCreated={organizationId => void handleOrganizationCreated(organizationId)}
                  />
                ) : selectedOrganization ? (
                  <OrganizationProfile
                    uid={user.uid}
                    organization={selectedOrganization}
                    canPublish={myOrganizations.some(item => item.id === selectedOrganization.id && ['owner', 'admin', 'editor'].includes(item.membershipRole || ''))}
                    canManage={myOrganizations.some(item => item.id === selectedOrganization.id && ['owner', 'admin'].includes(item.membershipRole || ''))}
                    canAssignAdmin={myOrganizations.some(item => item.id === selectedOrganization.id && item.membershipRole === 'owner')}
                    onBack={() => setSelectedOrganization(null)}
                    onPublish={() => {
                      setSelectedPublisherOrganization(selectedOrganization);
                      setSelectedOrganization(null);
                      setActiveTab('Create');
                    }}
                  />
                ) : (
                  <OrganizationDirectory
                    onSelect={organization => setSelectedOrganization(organization)}
                  />
                )}
              </section>
            )}
          </section>
        )}

        {activeTab === 'Profile' && (
          <section className="pulse-standard-page pulse-social-profile-page"
            onTouchStart={event => { const touch = event.touches[0]; profileTouchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null; }}
            onTouchEnd={event => {
              const start = profileTouchStart.current; profileTouchStart.current = null;
              const touch = event.changedTouches[0]; if (!start || !touch) return;
              const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
              if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
              const tabs = ['Posts', 'Reposts', 'Media'] as const;
              const current = tabs.indexOf(profileContentTab);
              const next = Math.max(0, Math.min(tabs.length - 1, current + (dx < 0 ? 1 : -1)));
              if (next !== current) setProfileContentTab(tabs[next]);
            }}>
            <header className="pulse-profile-topbar">
              <button type="button" className="pulse-profile-icon-button" aria-label="Open profile menu" onClick={() => setAccountMenuOpen(value => !value)}>
                <Menu size={22} />
              </button>
              <strong>Profile</strong>
              <div className="pulse-profile-topbar-actions">
                {isViewingOwnProfile && (
                  <button type="button" className="pulse-profile-icon-button" aria-label="Edit profile" onClick={() => {
                    setEditDisplayName(profile?.displayName ?? displayName);
                    setEditUsername(profile?.username ?? '');
                    setEditBio(profile?.bio ?? '');
                    setEditLocation(profile?.location ?? '');
                    setEditingProfile(true);
                  }}>
                    <SquarePen size={20} />
                  </button>
                )}
                <button type="button" className="pulse-profile-icon-button" aria-label="More profile options" onClick={() => { window.history.pushState({ ...(window.history.state || {}), pulseSettings: true }, '', '/settings/menu'); setSettingsHubOpen(true); }}>
                  <MoreVertical size={21} />
                </button>
              </div>
            </header>



            <div className="pulse-social-cover">
              {(activeProfile?.bannerURL || activeProfile?.coverPhotoURL) ? (
                <img src={activeProfile?.bannerURL || activeProfile?.coverPhotoURL || ''} alt={`${activeProfile?.displayName || 'Profile'} cover`} />
              ) : (
                <div className="pulse-social-cover-placeholder" aria-hidden="true" />
              )}
              {isViewingOwnProfile && (
                <div className="pulse-cover-controls">
                  <label className="pulse-photo-upload">
                    <Camera size={14} />
                    {profileCoverBusy ? `Uploading ${profileCoverProgress}%` : 'Change cover'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={profileCoverBusy} onChange={event => {
                      const file = event.currentTarget.files?.[0];
                      void changeProfileCover(file);
                      event.currentTarget.value = '';
                    }} />
                  </label>
                  {(profile?.bannerURL || profile?.coverPhotoURL) && (
                    <button type="button" className="pulse-photo-remove" onClick={() => void clearProfileCover()} disabled={profileCoverBusy}>
                      <Trash2 size={13} /> Remove
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="pulse-profile-identity">
              <div className="pulse-profile-avatar-actions">
                <div className="pulse-profile-avatar-wrap">
                  <Avatar name={activeProfile?.displayName || displayName} photoURL={activeProfile?.photoURL} />
                </div>
                <div className="pulse-profile-action-row">
                  {isViewingOwnProfile ? (
                    <>
                      <label className="pulse-profile-outline-action pulse-profile-upload-action">
                        <Camera size={15} /> {profilePhotoBusy ? `Uploading ${profilePhotoProgress}%` : 'Change Photo'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={profilePhotoBusy} onChange={event => {
                          const file = event.currentTarget.files?.[0];
                          void changeProfilePhoto(file);
                          event.currentTarget.value = '';
                        }} />
                      </label>
                    </>
                  ) : (
                    <>
                      <button type="button" className="pulse-profile-follow-action" onClick={() => void toggleFollow(activeProfile!)}>
                        {followingUids.includes(activeProfile?.uid || '') ? 'Following' : 'Follow'}
                      </button>
                      <button type="button" className="pulse-profile-message-action" onClick={() => activeProfile && void openMessage(activeProfile)} disabled={Boolean(activeProfile && blockedUids.includes(activeProfile.uid))}>
                        <MessageCircle size={16} /> Message
                      </button>
                      <button type="button" className="pulse-profile-block-action" onClick={() => activeProfile && void toggleMemberBlock(activeProfile)}>
                        {activeProfile && blockedUids.includes(activeProfile.uid) ? 'Unblock' : 'Block'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="pulse-profile-name-line">
                <h1>{activeProfile?.displayName || displayName}</h1>
                {(() => {
                  const verificationTier = (activeProfile as (PublicProfile & { verificationTier?: string; isVerified?: boolean }) | null)?.verificationTier;
                  const validTier = ['individual', 'business', 'pbo', 'government'].includes(verificationTier || '');
                  return validTier
                    ? <VerifiedBadge type={verificationTier as VerificationTier} size={20} />
                    : Boolean((activeProfile as (PublicProfile & { isVerified?: boolean }) | null)?.isVerified)
                      ? <BadgeCheck size={20} className="pulse-profile-verified" aria-label="Verified account" />
                      : null;
                })()}
              </div>
              <p className="pulse-profile-username">@{activeProfile?.username || profile?.username || user.uid.slice(0, 10)}</p>
              {activeProfile?.bio && <p className="pulse-profile-bio">{activeProfile.bio}</p>}

              <div className="pulse-profile-metadata">
                {activeProfile?.location && <span><MapPin size={14} /> {activeProfile.location}</span>}
                {timestampMillis(activeProfile?.createdAt) > 0 && (
                  <span><CalendarDays size={14} /> Joined {new Date(timestampMillis(activeProfile?.createdAt)).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
                )}
              </div>

              <div className="pulse-profile-stats-row">
                <div><strong>{formatProfileCount(activeProfile?.postsCount ?? profilePosts.length)}</strong><span>Posts</span></div>
                <button type="button" onClick={() => setRelationshipView(relationshipView === 'followers' ? null : 'followers')}>
                  <strong>{formatProfileCount(activeProfile?.followersCount ?? displayedFollowerUids.length)}</strong><span>Followers</span>
                </button>
                <button type="button" onClick={() => setRelationshipView(relationshipView === 'following' ? null : 'following')}>
                  <strong>{formatProfileCount(activeProfile?.followingCount ?? displayedFollowingUids.length)}</strong><span>Following</span>
                </button>
              </div>

              {(() => {
                const mutuals = (isViewingOwnProfile ? followerUids : viewedFollowerUids)
                  .filter(uid => (isViewingOwnProfile ? followingUids : viewedFollowingUids).includes(uid))
                  .slice(0, 3);
                return mutuals.length > 0 ? (
                  <div className="pulse-profile-mutuals">
                    <div className="pulse-profile-mutual-avatars">
                      {mutuals.map(uid => {
                        const person = relationshipProfiles[uid];
                        return <span key={uid}>{person ? <Avatar name={person.displayName} photoURL={person.photoURL} small /> : <i>{uid.slice(0, 2).toUpperCase()}</i>}</span>;
                      })}
                    </div>
                    <span>Followed by {mutuals.map(uid => relationshipProfiles[uid]?.displayName).filter(Boolean).slice(0, 2).join(', ') || 'people you know'}{mutuals.length > 2 ? ' and others' : ''}</span>
                  </div>
                ) : null;
              })()}
            </div>

            {relationshipView && (
              <div className="pulse-profile-relationships">
                <h3>{relationshipView === 'followers' ? 'Followers' : 'Following'}</h3>
                {(relationshipView === 'followers' ? displayedFollowerUids : displayedFollowingUids).map(uid => {
                  const person = relationshipProfiles[uid];
                  return <div className="pulse-relationship-row" key={uid}>
                    {person ? <><Avatar name={person.displayName} photoURL={person.photoURL} small /><span><strong>{person.displayName}</strong><small>@{person.username}</small></span></> : <span><small>Loading member profile…</small></span>}
                    {relationshipView === 'following' && person && <button onClick={() => void toggleFollow(person)}>Unfollow</button>}
                  </div>;
                })}
                {(relationshipView === 'followers' ? displayedFollowerUids : displayedFollowingUids).length === 0 && <p>No {relationshipView} yet.</p>}
              </div>
            )}

            <div className="pulse-profile-content-tabs" role="tablist" aria-label="Profile content">
              <button type="button" role="tab" aria-selected={profileContentTab === 'Posts'} className={profileContentTab === 'Posts' ? 'active' : ''} onClick={() => setProfileContentTab('Posts')}>
                <Grid2X2 size={17} /> Posts
              </button>
              <button type="button" role="tab" aria-selected={profileContentTab === 'Reposts'} className={profileContentTab === 'Reposts' ? 'active' : ''} onClick={() => setProfileContentTab('Reposts')}>
                <Repeat2 size={17} /> Reposts
              </button>
              <button type="button" role="tab" aria-selected={profileContentTab === 'Media'} className={profileContentTab === 'Media' ? 'active' : ''} onClick={() => setProfileContentTab('Media')}>
                <ImageIcon size={17} /> Media
              </button>
            </div>

            {profileContentTab === 'Media' && (
              <div className="pulse-profile-media-filters">
                <div>
                  {(['All', 'Photos', 'Videos'] as const).map(filter => (
                    <button key={filter} type="button" className={profileMediaFilter === filter ? 'active' : ''} onClick={() => setProfileMediaFilter(filter)}>{filter}</button>
                  ))}
                </div>
                <Grid2X2 size={17} />
              </div>
            )}

            {profileContentTab === 'Media' ? (
              <div className="pulse-profile-media-grid">
                {visibleProfilePosts.map(post => (
                  <button type="button" className="pulse-profile-media-tile" key={post.id}
                    onClick={() => setSelectedExplorePost(post)}
                    aria-label={`Open ${post.postType === 'video' ? 'video' : 'photo'} post`}>
                    {post.postType === 'image' && post.mediaURL
                      ? <img src={post.mediaURL} alt={post.caption || 'Profile media'} loading="lazy" />
                      : post.postType === 'video' && post.mediaURL
                        ? <><video src={post.mediaURL} muted playsInline preload="metadata" /><span className="pulse-profile-media-play"><Film size={22} fill="currentColor" /></span></>
                        : null}
                  </button>
                ))}
                {visibleProfilePosts.length === 0 && (
                  <div className="pulse-profile-no-posts">
                    No {profileMediaFilter === 'All' ? 'media' : profileMediaFilter.toLowerCase()} shared yet.
                  </div>
                )}
              </div>
            ) : (profileContentTab === 'Posts' || profileContentTab === 'Reposts') ? (
              <div className="pulse-profile-post-timeline">
                {visibleProfilePosts.map(post => {
                  const author = post.ownerUid === user.uid ? profile : peopleByUid.get(post.ownerUid);
                  const repostAttribution = profileContentTab === 'Reposts'
                    ? {
                        displayName: activeProfile?.displayName || (isViewingOwnProfile ? displayName : 'PULSE member'),
                        username: activeProfile?.username || 'member',
                        photoURL: activeProfile?.photoURL || '',
                        createdAt: post.repostedAt,
                      }
                    : undefined;
                  return (
                    <PulsePostCard
                      key={post.id}
                      post={post}
                      uid={user.uid}
                      viewerName={displayName}
                      viewerUsername={profile?.username || 'member'}
                      author={author}
                      avatar={<Avatar name={post.authorName || 'PULSE member'} photoURL={post.authorPhotoURL} small />}
                      following={Boolean(author && followingUids.includes(author.uid))}
                      className="pulse-profile-post-card"
                      repostAttribution={repostAttribution}
                      onOpenAuthor={() => { if (author) openMemberProfile(author); }}
                      onFollow={() => { if (author) void toggleFollow(author); }}
                      onOpenDetail={() => setSelectedExplorePost(post)}
                      onOpenImage={(url, items, index) => setViewingPostImage({ url, caption: post.caption, items, index })}
                      onHashtag={tag => { setExploreSearchOpen(true); setExploreSearchQuery(tag); setExploreFeed('For You'); setExploreType('All'); }}
                      onMention={username => {
                        const mentioned = people.find(person => person.username.toLowerCase() === username.toLowerCase());
                        if (mentioned) openMemberProfile(mentioned);
                        else { setExploreSearchOpen(true); setExploreSearchQuery('@' + username); }
                      }}
                      onSwipeDM={() => { if (author && author.uid !== user.uid) void openMessage(author); }}
                    />
                  );
                })}
                {visibleProfilePosts.length === 0 && (
                  <div className="pulse-profile-no-posts">
                    {profileContentTab === 'Reposts'
                      ? (isViewingOwnProfile ? 'You have not reposted anything yet.' : 'This member has not reposted anything yet.')
                      : (isViewingOwnProfile ? 'Your published posts will appear here.' : 'This member has not published any posts yet.')}
                  </div>
                )}
              </div>
            ) : null}


          </section>
        )}
      </main>

      {activeTab === 'Explore' && (
        <aside className="pulse-explore-discovery" aria-label="Explore discovery">
          <label className="pulse-discovery-search">
            <Search size={17} />
            <button type="button" onClick={() => setExploreSearchOpen(true)}>Search Explore</button>
          </label>
          <section className="pulse-discovery-section pulse-discovery-media">
            <div className="pulse-discovery-section-heading"><h2>Media type</h2></div>
            <div className="pulse-discovery-media-filters">
              {(['All', 'Posts', 'Photos', 'Videos'] as const).map(type => (
                <button type="button" key={type} className={exploreType === type ? 'active' : ''}
                  onClick={() => setExploreType(type)}>{type}</button>
              ))}
            </div>
          </section>
          <section className="pulse-discovery-section">
            <div className="pulse-discovery-section-heading">
              <h2>Suggested communities</h2>
              <button type="button" onClick={() => { setActivitySection('Discover'); setDiscoverKind('Organizations'); navigateMainTab('Activity'); }}>Explore</button>
            </div>
            <p>Find organisations and communities to connect with on PULSE.</p>
            <button type="button" className="pulse-discovery-community-link"
              onClick={() => { setActivitySection('Discover'); setDiscoverKind('Organizations'); navigateMainTab('Activity'); }}>
              <UsersRound size={17} /> Discover communities <ChevronRight size={16} />
            </button>
          </section>
          <section className="pulse-discovery-section">
            <div className="pulse-discovery-section-heading">
              <h2>People you may know</h2>
              <div className="pulse-discovery-heading-actions">
                <button type="button" aria-label="Refresh people suggestions" onClick={() => setPeopleSuggestionRefresh(value => value + 1)}><RefreshCw size={14} /></button>
                <button type="button" onClick={() => { setActivitySection('Discover'); setDiscoverKind('People'); navigateMainTab('Activity'); }}>See all</button>
              </div>
            </div>
            {suggestedPeople.slice(0, 4).map(person => (
              <div className="pulse-discovery-person" key={person.uid}>
                <button type="button" className="pulse-discovery-person-profile" onClick={() => openMemberProfile(person)}>
                  <Avatar name={person.displayName} photoURL={person.photoURL} small />
                  <span><strong>{person.displayName}</strong><small>@{person.username || 'member'}</small></span>
                </button>
                <button type="button" className="pulse-discovery-follow" onClick={() => void toggleFollow(person)}>Follow</button>
              </div>
            ))}
            {people.filter(person => person.uid !== user.uid && !followingUids.includes(person.uid)).length === 0 && (
              <p className="pulse-discovery-muted">You're connected with everyone currently suggested.</p>
            )}
          </section>
          <section className="pulse-discovery-section">
            <div className="pulse-discovery-section-heading">
              <h2>Trending topics</h2><span>From recent posts</span>
            </div>
            {exploreTrendingTopics.length ? exploreTrendingTopics.map(([tag, count]) => (
              <button type="button" className="pulse-discovery-topic" key={tag}
                onClick={() => { setExploreSearchOpen(true); setExploreSearchQuery(tag); setExploreFeed('For You'); setExploreType('All'); }}>
                <span><strong>{tag}</strong><small>{count} post{count === 1 ? '' : 's'}</small></span><ChevronRight size={15} />
              </button>
            )) : <p className="pulse-discovery-muted">Topics will appear as people publish and discuss posts.</p>}
          </section>
        </aside>
      )}

      {viewingPostImage && (
        <PostMediaLightbox
          items={viewingPostImage.items}
          initialIndex={viewingPostImage.index}
          caption={viewingPostImage.caption}
          onClose={() => setViewingPostImage(null)}
        />
      )}
      {viewingStory && (
        <div className="pulse-story-viewer pulse-story-viewer-premium" role="dialog" aria-modal="true" aria-label="PULSE Story">
          <div className="pulse-story-progress-row">
            {storyQueue.map((item, index) => <span key={item.id} className={index < storyQueueIndex ? 'is-complete' : index === storyQueueIndex ? 'is-current' : ''} />)}
          </div>
          <div className="pulse-story-viewer-top">
            <span><Avatar name={viewingStory.authorName || 'PULSE member'} photoURL={viewingStory.authorPhotoURL} small /> <strong>{viewingStory.authorName || 'PULSE member'}</strong><small>24h</small></span>
            <button type="button" onClick={closeStoryViewer} aria-label="Close story"><X size={20} /></button>
          </div>
          <div className="pulse-story-viewer-media" onClick={event => {
            if ((event.target as HTMLElement).closest('video')) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            moveStory(event.clientX < bounds.left + bounds.width * 0.35 ? -1 : 1);
          }}>
            {viewingStory.postType === 'image' && viewingStory.mediaURL && <img src={viewingStory.mediaURL} alt="PULSE story" />}
            {viewingStory.postType === 'video' && viewingStory.mediaURL && <video src={viewingStory.mediaURL} controls autoPlay playsInline onEnded={() => moveStory(1)} />}
            {viewingStory.postType === 'text' && <p>{viewingStory.caption}</p>}
          </div>
          {viewingStory.caption && viewingStory.postType !== 'text' && <p className="pulse-story-viewer-caption">{viewingStory.caption}</p>}
          <div className="pulse-story-viewer-nav">
            <button type="button" onClick={() => moveStory(-1)} disabled={storyQueueIndex === 0} aria-label="Previous story"><ChevronLeft size={22} /></button>
            <span>{storyQueueIndex + 1} of {storyQueue.length}</span>
            <button type="button" onClick={() => moveStory(1)} aria-label="Next story"><ChevronRight size={22} /></button>
          </div>
        </div>
      )}
      <SettingsHub
        open={settingsHubOpen}
        userId={user.uid}
        onClose={() => { if (window.location.pathname.startsWith('/settings')) window.history.replaceState({}, '', '/'); setSettingsHubOpen(false); }}
        username={profile?.username || user.uid.slice(0, 10)}
        email={user.email}
        authProviderIds={user.providerData.map(provider => provider.providerId)}
        lastSignInTime={user.metadata.lastSignInTime}
        onSignOut={() => void handleSignOut()}
        discoverable={Boolean(profile?.discoverable)}
        onDiscoverabilityChange={value => void toggleDiscoverability(value)}
        privacyPreferences={privacyPreferences}
        notificationPreferences={notificationPreferences}
        onPrivacyPreferenceChange={(key, value) => {
          void updatePrivacyPreferences(user.uid, { [key]: value } as Partial<PulsePrivacyPreferences>)
            .catch(error => setError(error instanceof Error ? error.message : 'Privacy setting could not be saved.'));
        }}
        onNotificationPreferenceChange={(key, value) => {
          void updateNotificationPreferences(user.uid, { [key]: value } as Partial<PulseNotificationPreferences>)
            .catch(error => setError(error instanceof Error ? error.message : 'Notification preference could not be saved.'));
        }}
        onEditProfile={() => {
          if (window.location.pathname.startsWith('/settings')) window.history.replaceState({}, '', '/');
          setEditDisplayName(profile?.displayName ?? displayName);
          setEditUsername(profile?.username ?? '');
          setEditBio(profile?.bio ?? '');
          setEditLocation(profile?.location ?? '');
          setSettingsHubOpen(false);
          setEditingProfile(true);
        }}
        onOpenOrganizationWorkspace={() => { if (window.location.pathname.startsWith('/settings')) window.history.replaceState({}, '', '/'); setSettingsHubOpen(false); openOrganizationWorkspace(); }}
        isPlatformAdmin={isPlatformAdmin}
        isOwnProfile={isViewingOwnProfile}
        onOpenVerificationQueue={() => { if (window.location.pathname.startsWith('/settings')) window.history.replaceState({}, '', '/'); setSettingsHubOpen(false); setOrganizationReviewOpen(true); }}
        onOpenActivityCenter={() => { if (window.location.pathname.startsWith('/settings')) window.history.replaceState({}, '', '/'); setSettingsHubOpen(false); setActiveTab('Activity'); }}
        shareUrl={`${window.location.origin}/?profile=${activeProfile?.uid || user.uid}`}
      />
      {organizationReviewOpen && isPlatformAdmin && (
        <div className="pulse-org-review-overlay">
          <OrganizationReviewQueue uid={user.uid} onBack={() => setOrganizationReviewOpen(false)} />
        </div>
      )}
      {editingProfile && isViewingOwnProfile && (
        <div className="pulse-profile-edit-overlay" role="dialog" aria-modal="true" aria-label="Edit profile">
          <form className="pulse-profile-edit-modal" onSubmit={event => { event.preventDefault(); void saveProfile(); }}>
            <header><strong>Edit profile</strong><button type="button" onClick={() => setEditingProfile(false)} aria-label="Close edit profile"><X size={20}/></button></header>
            <label>Display name<input value={editDisplayName} onChange={event => setEditDisplayName(event.target.value)} maxLength={60} required /></label>
            <label>Username<input value={editUsername} onChange={event => setEditUsername(event.target.value)} maxLength={30} required /></label>
            <label>Bio<textarea value={editBio} onChange={event => setEditBio(event.target.value)} maxLength={160} rows={3} /><small>{editBio.length}/160</small></label>
            <label>Location<input value={editLocation} onChange={event => setEditLocation(event.target.value)} maxLength={80} placeholder="e.g. Mombasa, Kenya" /></label>
            <div className="pulse-profile-actions"><button type="button" onClick={() => setEditingProfile(false)}>Cancel</button><button type="submit" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save profile'}</button></div>
          </form>
        </div>
      )}
      {!(activeTab === 'Chats' && selectedId) && (
      <nav className="pulse-bottom-nav" aria-label="Main navigation">
        {tabs.map(({ label, icon: Icon }) => (
          <button
            key={label}
            className={activeTab === label ? 'active' : ''}
            onClick={() => navigateMainTab(label)}
            aria-current={activeTab === label ? 'page' : undefined}
          >
            <span className="pulse-bottom-nav-icon">
              <Icon size={21} />
              {label === 'Activity' && unreadNotificationCount > 0 && (
                <span className="pulse-bottom-nav-badge">{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>
              )}
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      )}
    </div>
  );
}

export default App;
