import { useEffect, useMemo, useState } from 'react';
import type { PulsePrivacyPreferences, PulseNotificationPreferences } from '../../lib/pulse-data';
import { collection, doc, getDoc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { DEFAULT_GLOBAL_PREFERENCES, saveGlobalPreferences, watchGlobalPreferences, type PulseGlobalPreferences } from './preferences';
import { translateSettingsLabel } from '../../lib/settings-locale';
import {
  ArrowLeft, Search, ChevronRight, UserRound, Shield, LockKeyhole, Bell,
  BadgeCheck, Wallet, MessageCircle, Palette, Accessibility, Database,
  Moon, Sun, Sparkles, Building2, Users, Landmark, Share2, X, Check,
  Download, Settings2, FileText, LogOut,
} from 'lucide-react';

type SettingsPage = 'menu' | 'home' | 'account' | 'security' | 'privacy' | 'content' | 'parental' | 'activity' | 'help' | 'notifications' | 'subscription' | 'monetization' | 'chat' | 'appearance' | 'accessibility' | 'storage';

type Props = {
  open: boolean;
  onClose: () => void;
  userId: string;
  username: string;
  email?: string | null;
  authProviderIds: string[];
  lastSignInTime?: string | null;
  onSignOut: () => void;
  discoverable: boolean;
  onDiscoverabilityChange: (value: boolean) => void;
  privacyPreferences: PulsePrivacyPreferences;
  notificationPreferences: PulseNotificationPreferences;
  onPrivacyPreferenceChange: (key: keyof PulsePrivacyPreferences, value: boolean) => void;
  onNotificationPreferenceChange: (key: keyof PulseNotificationPreferences, value: boolean) => void;
  onEditProfile: () => void;
  onOpenOrganizationWorkspace: () => void;
  isPlatformAdmin: boolean;
  shareUrl: string;
  isOwnProfile: boolean;
  onOpenVerificationQueue: () => void;
  onOpenActivityCenter: () => void;
};

const sections: Array<{ id: Exclude<SettingsPage, 'menu' | 'home'>; title: string; detail: string; icon: typeof UserRound; keywords: string }> = [
  { id: 'account', title: 'Profiles & Pages', detail: 'Personal identity, creator profile and organization pages', icon: UserRound, keywords: 'username email phone password personal creator business pbo ngo cbo organization newsroom page profile identity team' },
  { id: 'security', title: 'Security & access', detail: 'Login security and connected devices', icon: Shield, keywords: 'two factor 2fa sessions devices password' },
  { id: 'privacy', title: 'Privacy & safety', detail: 'Audience, tagging, mentions and safety', icon: LockKeyhole, keywords: 'discoverable dm direct messages read receipts blocked muted audience tagging mentions mute unblock' },
  { id: 'content', title: 'Content preferences', detail: 'Sensitive media, muted words and recommendations', icon: Palette, keywords: 'sensitive media hide content muted words topics recommendations' },
  { id: 'activity', title: 'Activity Center', detail: 'Your posts, replies and interactions', icon: Bell, keywords: 'activity posts replies likes reposts bookmarks visibility comment permissions' },
  { id: 'notifications', title: 'Notifications', detail: 'Choose what PULSE tells you about', icon: Bell, keywords: 'push alerts likes comments follows messages' },
  { id: 'subscription', title: 'Subscription & badges', detail: 'PULSE+ plans and verification applications', icon: BadgeCheck, keywords: 'pulse plus verified verification business pbo government' },
  { id: 'monetization', title: 'Creator & Business Studio', detail: 'Creator tools, business growth, analytics and monetization', icon: Wallet, keywords: 'creator earnings gifts sparks ads subscriptions mpesa bank campaigns sponsored analytics eligibility studio business' },
  { id: 'chat', title: 'Chat & Timeline', detail: 'Messaging and feed preferences', icon: MessageCircle, keywords: 'wallpaper autoplay timeline media' },
  { id: 'appearance', title: 'Appearance', detail: 'Themes and overlay colors', icon: Palette, keywords: 'theme dark light navy accent color' },
  { id: 'accessibility', title: 'Accessibility & languages', detail: 'Language and display preferences', icon: Accessibility, keywords: 'english kiswahili language accessibility' },
  { id: 'storage', title: 'Storage & data', detail: 'Manage mobile data and storage', icon: Database, keywords: 'data saver cache mobile bundles storage' },
];

const accents = [
  { name: 'PULSE Blue', value: '#3B82F6', premium: false },
  { name: 'Violet', value: '#8B5CF6', premium: false },
  { name: 'Emerald', value: '#10B981', premium: true },
  { name: 'Royal Gold', value: '#F59E0B', premium: true },
  { name: 'Rose', value: '#F43F5E', premium: true },
  { name: 'Cyan', value: '#06B6D4', premium: true },
];

const fontOptions = [
  { id: 'inter', name: 'Inter', sample: 'Clean and modern', stack: 'Inter, ui-sans-serif, system-ui, sans-serif' },
  { id: 'system', name: 'System', sample: 'Native device font', stack: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif' },
  { id: 'arial', name: 'Arial', sample: 'Familiar and clear', stack: 'Arial, Helvetica, sans-serif' },
  { id: 'georgia', name: 'Georgia', sample: 'Classic serif style', stack: 'Georgia, "Times New Roman", serif' },
] as const;


export default function SettingsHub(props: Props) {
  const { open, onClose, userId, username, email, authProviderIds, lastSignInTime, onSignOut, discoverable, onDiscoverabilityChange, privacyPreferences, notificationPreferences, onPrivacyPreferenceChange, onNotificationPreferenceChange, onEditProfile, onOpenOrganizationWorkspace, isPlatformAdmin, shareUrl, isOwnProfile, onOpenVerificationQueue, onOpenActivityCenter } = props;
  const [page, setPage] = useState<SettingsPage>(() => {
    const path = window.location.pathname;
    if (path === '/settings') return 'home';
    if (path === '/settings/menu') return 'menu';
    if (path.startsWith('/settings/')) {
      const section = path.slice('/settings/'.length) as SettingsPage;
      return sections.some(item => item.id === section) || section === 'parental' || section === 'help'
        ? section
        : 'home';
    }
    return 'menu';
  });
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState<PulseGlobalPreferences['theme']>(DEFAULT_GLOBAL_PREFERENCES.theme);
  const [accent, setAccent] = useState(DEFAULT_GLOBAL_PREFERENCES.accent);
  const [locale, setLocale] = useState<PulseGlobalPreferences['locale']>(DEFAULT_GLOBAL_PREFERENCES.locale);
  const [fontScale, setFontScale] = useState(DEFAULT_GLOBAL_PREFERENCES.fontScale);
  const [fontFamily, setFontFamily] = useState<PulseGlobalPreferences['fontFamily']>(DEFAULT_GLOBAL_PREFERENCES.fontFamily);
  const [highContrast, setHighContrast] = useState(DEFAULT_GLOBAL_PREFERENCES.highContrast);
  const [reducedMotion, setReducedMotion] = useState(DEFAULT_GLOBAL_PREFERENCES.reducedMotion);
  const [autoplayMedia, setAutoplayMedia] = useState(DEFAULT_GLOBAL_PREFERENCES.autoplayMedia);
  const [dataSaver, setDataSaver] = useState(DEFAULT_GLOBAL_PREFERENCES.dataSaver);
  const [chatEnterToSend, setChatEnterToSend] = useState(DEFAULT_GLOBAL_PREFERENCES.chatEnterToSend);
  const [isPulsePlus, setIsPulsePlus] = useState(false);
  const [premiumPrompt, setPremiumPrompt] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheUsage, setCacheUsage] = useState<string>('Checking…');
  const [applicationTier, setApplicationTier] = useState<'business' | 'pbo' | 'government'>('pbo');

  // SettingsHub stays mounted while closed. Re-read the route whenever it opens
  // so Profile ⋮ always starts at the quick-action sheet and deep links open
  // the requested section instead of retaining a stale page from the last visit.
  useEffect(() => {
    if (!open) return;
    const path = window.location.pathname;
    if (path === '/settings/menu') {
      setPage('menu');
      return;
    }
    if (path === '/settings') {
      setPage('home');
      return;
    }
    if (path.startsWith('/settings/')) {
      const section = path.slice('/settings/'.length) as SettingsPage;
      setPage(sections.some(item => item.id === section) || section === 'parental' || section === 'help'
        ? section
        : 'home');
    }
  }, [open]);

  useEffect(() => {
    if (!userId || !db) { setIsPulsePlus(false); return; }
    return onSnapshot(
      doc(db, 'users', userId, 'entitlements', 'pulsePlus'),
      snapshot => setIsPulsePlus(snapshot.exists() && snapshot.data().active === true),
      () => setIsPulsePlus(false),
    );
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    return watchGlobalPreferences(userId, preferences => {
      setTheme(preferences.theme); setAccent(preferences.accent); setLocale(preferences.locale);
      setFontScale(preferences.fontScale); setFontFamily(preferences.fontFamily); setHighContrast(preferences.highContrast);
      setReducedMotion(preferences.reducedMotion); setAutoplayMedia(preferences.autoplayMedia);
      setDataSaver(preferences.dataSaver); setChatEnterToSend(preferences.chatEnterToSend);
    }, error => window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Settings could not be loaded: ' + error.message })));
  }, [userId]);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      root.dataset.pulseTheme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      root.dataset.pulseThemeMode = theme;
    };
    applyTheme(); media.addEventListener?.('change', applyTheme);
    root.style.setProperty('--accent-primary', accent);
    root.style.setProperty('--pulse-font-scale', String(fontScale));
    const selectedFont = fontOptions.find(option => option.id === fontFamily) || fontOptions[0];
    root.style.setProperty('--pulse-font-family', selectedFont.stack);
    root.style.fontSize = `${fontScale * 100}%`;
    root.dataset.pulseHighContrast = String(highContrast);
    root.dataset.pulseReducedMotion = String(reducedMotion);
    root.dataset.pulseAutoplay = String(autoplayMedia);
    root.dataset.pulseDataSaver = String(dataSaver);
    root.dataset.pulseChatEnterToSend = String(chatEnterToSend);
    root.dataset.pulseLocale = locale;
    return () => media.removeEventListener?.('change', applyTheme);
  }, [theme, accent, locale, fontScale, fontFamily, highContrast, reducedMotion, autoplayMedia, dataSaver, chatEnterToSend]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { if (premiumPrompt) setPremiumPrompt(false); else onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, premiumPrompt, onClose]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const estimate = await navigator.storage?.estimate?.();
        if (!active) return;
        if (!estimate || typeof estimate.usage !== 'number') { setCacheUsage('Unavailable on this browser'); return; }
        const mb = estimate.usage / (1024 * 1024);
        setCacheUsage(mb < 1 ? `${Math.round(estimate.usage / 1024)} KB` : `${mb.toFixed(1)} MB`);
      } catch {
        if (active) setCacheUsage('Unavailable on this browser');
      }
    })();
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? sections.filter(item => (item.title + ' ' + item.detail + ' ' + item.keywords).toLowerCase().includes(query)) : sections;
  }, [search]);

  if (!open) return null;

  const persistPreference = (patch: Partial<PulseGlobalPreferences>) => {
    if (!userId) return;
    void saveGlobalPreferences(userId, patch).catch(error => window.dispatchEvent(new CustomEvent('pulse:toast', { detail: error instanceof Error ? error.message : 'Your setting could not be saved.' })));
  };
  const refreshCacheUsage = async () => {
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (!estimate || typeof estimate.usage !== 'number') { setCacheUsage('Unavailable on this browser'); return; }
      const mb = estimate.usage / (1024 * 1024);
      setCacheUsage(mb < 1 ? `${Math.round(estimate.usage / 1024)} KB` : `${mb.toFixed(1)} MB`);
    } catch { setCacheUsage('Unavailable on this browser'); }
  };
  const clearAppCache = async () => {
    if (!('caches' in window) || clearingCache) {
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Offline cache clearing is not supported by this browser.' }));
      return;
    }
    setClearingCache(true);
    try {
      const names = await window.caches.keys();
      const appCaches = names.filter(name => name.startsWith('workbox-'));
      const results = await Promise.all(appCaches.map(name => window.caches.delete(name)));
      const removed = results.filter(Boolean).length;
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: removed ? `Cleared ${removed} PULSE offline cache(s). Reload the app to refresh offline assets.` : 'No PULSE offline cache was found to clear.' }));
      await refreshCacheUsage();
    } catch (error) {
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: error instanceof Error ? error.message : 'The offline cache could not be cleared.' }));
    } finally { setClearingCache(false); }
  };
  const downloadAccountData = async () => {
    if (!userId || !db || exportingData) return;
    setExportingData(true);
    try {
      const firestore = db;
      const [
        account, publicProfile, posts, notifications, settings, devices,
        blockedUsers, savedPosts, following, conversationPreferences,
        outgoingFollows, incomingFollows, conversations,
      ] = await Promise.all([
        getDoc(doc(firestore, 'users', userId)),
        getDoc(doc(firestore, 'publicProfiles', userId)),
        getDocs(query(collection(firestore, 'posts'), where('ownerUid', '==', userId))),
        getDocs(query(collection(firestore, 'notifications'), where('recipientUid', '==', userId))),
        getDocs(collection(firestore, 'users', userId, 'settings')),
        getDocs(collection(firestore, 'users', userId, 'devices')),
        getDocs(collection(firestore, 'users', userId, 'blockedUsers')),
        getDocs(collection(firestore, 'users', userId, 'savedPosts')),
        getDocs(collection(firestore, 'users', userId, 'following')),
        getDocs(collection(firestore, 'users', userId, 'conversationPreferences')),
        getDocs(query(collection(firestore, 'followRelationships'), where('followerUid', '==', userId))),
        getDocs(query(collection(firestore, 'followRelationships'), where('followingUid', '==', userId))),
        getDocs(query(collection(firestore, 'conversations'), where('participants', 'array-contains', userId))),
      ]);
      const rows = (snapshot: typeof posts) => snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      const conversationData = await Promise.all(conversations.docs.map(async conversation => {
        const messages = await getDocs(collection(firestore, 'conversations', conversation.id, 'messages'));
        return { id: conversation.id, ...conversation.data(), messages: rows(messages) };
      }));
      const payload = {
        product: 'PULSE',
        exportVersion: 1,
        exportedAt: new Date().toISOString(),
        account: account.exists() ? account.data() : null,
        publicProfile: publicProfile.exists() ? publicProfile.data() : null,
        posts: rows(posts),
        receivedNotifications: rows(notifications),
        settings: rows(settings),
        devices: rows(devices),
        blockedUsers: rows(blockedUsers),
        savedPosts: rows(savedPosts),
        following: rows(following),
        conversationPreferences: rows(conversationPreferences),
        outgoingFollowRelationships: rows(outgoingFollows),
        incomingFollowRelationships: rows(incomingFollows),
        conversations: conversationData,
        mediaNotice: 'Media binaries are not included. Exported post and message records retain their available media URLs and metadata.',
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pulse-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Your PULSE account data export has been prepared.' }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent('pulse:toast', { detail: error instanceof Error ? error.message : 'Your account data could not be exported.' }));
    } finally {
      setExportingData(false);
    }
  };
  const navigate = (next: SettingsPage) => {
    setPage(next);
    setSearch('');
    const path = next === 'home' ? '/settings' : next === 'menu' ? '/settings/menu' : '/settings/' + next;
    window.history.replaceState({ ...(window.history.state || {}), pulseSettings: true }, '', path);
  };
  const shareProfile = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'PULSE profile', url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Profile link copied' })); }
    } catch { /* Share sheet dismissed or clipboard unavailable. */ }
  };
  const toggle = (label: string, value: boolean, change: (next: boolean) => void) => (
    <button type="button" className={`pulse-settings-toggle ${value ? 'is-on' : ''}`} aria-label={label} aria-pressed={value} onClick={() => change(!value)}><span /><i /></button>
  );
  const row = (title: string, detail: string, Icon: typeof UserRound, action: () => void, extra?: string) => (
    <button type="button" className="pulse-settings-row" onClick={action}><span className="pulse-settings-row-icon"><Icon size={19}/></span><span className="pulse-settings-row-copy"><strong>{title}</strong><small>{detail}</small></span>{extra && <small className="pulse-settings-row-extra">{extra}</small>}<ChevronRight size={18}/></button>
  );
  const back = () => navigate(page === 'subscription' || page === 'monetization' || page === 'appearance' ? 'home' : 'home');

  return (
    <div className="pulse-settings-overlay" role="dialog" aria-modal="true" aria-label="PULSE settings">
      {page === 'menu' ? (
        <><button className="pulse-settings-scrim" aria-label="Close menu" onClick={onClose}/><section className="pulse-settings-sheet"><div className="pulse-settings-sheet-handle"/><div className="pulse-settings-sheet-head"><strong>Profile options</strong><button onClick={onClose} aria-label="Close"><X size={20}/></button></div>
          {isOwnProfile && row('Settings and privacy', 'Account, privacy, notifications and appearance', Settings2, () => navigate('home'))}
          {isOwnProfile && row('PULSE+ & Verification Badges', 'Plans and account verification', BadgeCheck, () => navigate('subscription'))}
          {isOwnProfile && row('Creator & Business Studio', 'Creator tools, growth and monetization', Wallet, () => navigate('monetization'))}
          {row('Share profile', 'Share your PULSE profile link', Share2, () => void shareProfile())}
        </section></>
      ) : (
        <section className="pulse-settings-screen">
          <header className="pulse-settings-header">
            <button className="pulse-settings-back" onClick={page === 'home' ? onClose : back} aria-label={page === 'home' ? 'Close settings' : 'Back'}><ArrowLeft size={21}/></button>
            <div className="pulse-settings-search"><Search size={18}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder={translateSettingsLabel(locale, "Search settings")} aria-label="Search settings" /></div>
            {search && <button className="pulse-settings-clear" onClick={() => setSearch('')} aria-label="Clear search"><X size={17}/></button>}
          </header>
          <div className="pulse-settings-scroll">
            {page === 'home' && (
              <>
                <div className="pulse-settings-account-summary"><div className="pulse-settings-account-avatar">{username.slice(0,1).toUpperCase() || 'P'}</div><div><strong>@{username}</strong><small>{email || 'Personal PULSE account'}</small></div><button onClick={onEditProfile}>Edit profile</button></div>
                <h2>{translateSettingsLabel(locale, "Settings & Privacy")}</h2>
                {filtered.length ? filtered.map(item => row(translateSettingsLabel(locale, item.title), translateSettingsLabel(locale, item.detail), item.icon, () => navigate(item.id), item.id === 'subscription' ? 'PULSE+' : undefined)) : <p className="pulse-settings-empty">No settings match “{search}”.</p>}
                {isPlatformAdmin && <div className="pulse-settings-admin-link">{row('Organization workspace', 'Manage your organization identity and team', Building2, onOpenOrganizationWorkspace)}{row('Verification review queue', 'Review pending PBO, CBO and business evidence', BadgeCheck, onOpenVerificationQueue)}</div>}
              </>
            )}
            {page === 'account' && <>
              <h2>Profiles &amp; Pages</h2>
              <p className="pulse-settings-intro">Manage your personal profile and the organization pages connected to your PULSE sign-in. Your personal account stays separate from every organization workspace.</p>

              <div className="pulse-settings-section-label">Personal profile</div>
              <div className="pulse-settings-info-row"><span>Username</span><strong>@{username}</strong></div>
              <div className="pulse-settings-info-row"><span>Email</span><strong>{email || 'Not added'}</strong></div>
              {row('Edit profile details', 'Update your display name, username, bio and location', UserRound, onEditProfile)}

              <div className="pulse-settings-section-label">Sign-in &amp; account</div>
              <div className="pulse-settings-info-row"><span>Password</span><strong>Managed by your sign-in provider</strong></div>
              <p className="pulse-settings-note">Password changes must be completed with the provider you use to sign in. PULSE does not currently offer an in-app password-change flow.</p>
              <div className="pulse-settings-info-row"><span>Account deactivation</span><strong>Not available yet</strong></div>
              <div className="pulse-settings-info-row"><span>Account deletion</span><strong>Not available yet</strong></div>
              <p className="pulse-settings-note">These actions need secure account lifecycle services, identity re-authentication, confirmation and recovery handling. They are not enabled in this build.</p>

              <div className="pulse-settings-section-label">Pages &amp; creator tools</div>
              <div className="pulse-settings-choice-list">
                <span>Personal profile <small>Your existing @{username} identity is your member account.</small></span>
                <span>Organization pages <small>Businesses, PBOs, CBOs, publishers and institutions have separate public pages, memberships and verification status.</small></span>
                {row('Manage organization pages', 'Create pages, review invitations, manage team access and edit organization details', Building2, onOpenOrganizationWorkspace)}
                {row('Creator & Business Studio', 'Open creator and business tools; a separate creator identity is not enabled yet', Wallet, () => navigate('monetization'))}
              </div>
              <p className="pulse-settings-note">New organization pages start unverified. Page ownership and team permissions are enforced by the organization backend; verification is reviewed separately.</p>
              {row('Help & legal', 'Support, community guidelines and PULSE policies', FileText, () => navigate('help'))}
            </>}
            {page === 'security' && <><h2>Security &amp; access</h2><p className="pulse-settings-intro">Review how you sign in and protect the session currently open on this device.</p><div className="pulse-settings-security-heading"><span className="pulse-settings-security-mark"><Shield size={20}/></span><div><strong>Your account is signed in</strong><small>Firebase Authentication is managing this session.</small></div><span className="pulse-settings-security-live">Active</span></div><h3>Sign-in methods</h3><div className="pulse-settings-info-row"><span>Connected provider</span><strong>{authProviderIds.length ? authProviderIds.map(id => id === 'password' ? 'Email & password' : id === 'google.com' ? 'Google' : id).join(', ') : 'Provider unavailable'}</strong></div><div className="pulse-settings-info-row"><span>Account email</span><strong>{email || 'Not provided by sign-in provider'}</strong></div><div className="pulse-settings-info-row"><span>Last sign-in</span><strong>{lastSignInTime ? new Date(lastSignInTime).toLocaleString() : 'Not supplied by provider'}</strong></div><p className="pulse-settings-note">Password changes and recovery are handled by your sign-in provider. PULSE does not store or display your password. If you use Google, manage password and recovery in your Google Account.</p><h3>This device</h3><div className="pulse-settings-info-row"><span>Current session</span><strong>This browser · Signed in</strong></div><button type="button" className="pulse-settings-security-signout" onClick={onSignOut}><LogOut size={17}/> Sign out of this device</button><h3>Additional protection</h3><div className="pulse-settings-info-row"><span>Two-factor authentication</span><strong>Managed by provider / not configured in PULSE</strong></div><div className="pulse-settings-info-row"><span>Other active sessions</span><strong>Remote session management not yet available</strong></div><p className="pulse-settings-note">Signing out here ends this browser's Firebase session. It does not revoke sessions on other devices. Remote sign-out, trusted-device history and in-app two-step verification require a secure server-side session-management service and are not presented as active controls.</p></>}
            {page === 'privacy' && <><h2>Privacy &amp; safety</h2><p className="pulse-settings-intro">These controls are saved to your account and enforced by PULSE.</p><div className="pulse-settings-control-row"><span><strong>Discoverable</strong><small>Allow members to find your public profile.</small></span>{toggle('Discoverability', discoverable, onDiscoverabilityChange)}</div><div className="pulse-settings-control-row"><span><strong>Allow direct messages</strong><small>When off, other members cannot start a new direct conversation or send messages to you.</small></span>{toggle('Direct messages', privacyPreferences.allowDirectMessages, value => onPrivacyPreferenceChange('allowDirectMessages', value))}</div><div className="pulse-settings-control-row"><span><strong>Read receipts</strong><small>When off, PULSE stops sharing your read position with conversation participants.</small></span>{toggle('Read receipts', privacyPreferences.readReceipts, value => onPrivacyPreferenceChange('readReceipts', value))}</div><div className="pulse-settings-info-row"><span>Tagging permissions</span><strong>Not yet connected</strong></div><div className="pulse-settings-info-row"><span>Post audience and comment permissions</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Muted and blocked accounts</span><strong>Block or unblock from member profile options; central list management is not yet available</strong></div><p className="pulse-settings-note">Changes apply to new message and read-receipt writes. Existing conversations remain visible in your inbox.</p>{row('Parental controls', 'Supervision and age-appropriate safety — not yet enabled', Shield, () => navigate('parental'))}</>}
            {page === 'content' && <><h2>Content preferences</h2><p className="pulse-settings-intro">Controls will appear here when they affect the feed and are enforced consistently.</p><div className="pulse-settings-info-row"><span>Sensitive media filtering</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Muted words and topics</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Recommendation controls</span><strong>Not yet available</strong></div><p className="pulse-settings-note">PULSE is not saving switches that do not currently change what you see. Author media labels and feed filtering are required before these controls can be enabled.</p></>}
            {page === 'parental' && <><h2>Parental controls</h2><p className="pulse-settings-intro">PULSE takes age-appropriate safety seriously. Supervision controls require verified age handling, consent, and secure enforcement.</p><div className="pulse-settings-hero"><span><Shield size={19}/> Safety first</span><h2>Supervision is not enabled yet.</h2><p>We will not show pretend parental controls. Age-aware content restrictions, supervised account linking, and interaction limits will appear here only after the required backend and consent flows are ready.</p></div><div className="pulse-settings-info-row"><span>Supervised accounts</span><strong>Not available</strong></div><div className="pulse-settings-info-row"><span>Age-based content limits</span><strong>Not available</strong></div><div className="pulse-settings-info-row"><span>Parent or guardian approval</span><strong>Not available</strong></div></>}
            {page === 'activity' && <><h2>Activity Center</h2><p className="pulse-settings-intro">Review what you have shared and how people interact with your account.</p>{row('Open Activity', 'Notifications, follows and recent interactions', Bell, onOpenActivityCenter)}<div className="pulse-settings-info-row"><span>Post visibility controls</span><strong>Available only where post data supports them</strong></div><div className="pulse-settings-info-row"><span>Comment permissions</span><strong>Not yet available as a profile-wide control</strong></div><p className="pulse-settings-note">The Activity tab currently provides the existing activity feed. A complete personal activity archive for posts, replies, likes, reposts and bookmarks requires additional data queries and is not claimed as complete in this milestone.</p></>}
            {page === 'help' && <><h2>Help and legal</h2><p className="pulse-settings-intro">Find support and understand the standards that keep PULSE safe.</p><div className="pulse-settings-info-row"><span>Report a problem</span><strong>Support destination not configured</strong></div><div className="pulse-settings-info-row"><span>Community Guidelines</span><strong>Publication pending</strong></div><div className="pulse-settings-info-row"><span>Privacy Policy</span><strong>Publication pending</strong></div><div className="pulse-settings-info-row"><span>Terms of Service</span><strong>Publication pending</strong></div><p className="pulse-settings-note">These entries remain non-clickable until official PULSE support and legal-policy destinations are published. We should not invent policy URLs or display placeholder policies as legal documents.</p></>}
            {page === 'notifications' && <><h2>Notifications</h2><p className="pulse-settings-intro">Choose which in-app activity records PULSE creates for your account.</p>{([{name:'Likes and reactions',key:'likes'},{name:'Comments and replies',key:'comments'},{name:'New followers',key:'follows'},{name:'Mentions',key:'mentions'},{name:'Reposts',key:'reposts'}] as const).map(item=><div className="pulse-settings-control-row" key={item.key}><span><strong>{item.name}</strong><small>Saved to your account and enforced when new Activity records are created.</small></span>{toggle(item.name, notificationPreferences[item.key], value=>onNotificationPreferenceChange(item.key,value))}</div>)}<div className="pulse-settings-info-row"><span>Push notifications</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Direct-message alerts</span><strong>Not yet available</strong></div><p className="pulse-settings-note">These preferences control new in-app Activity records. They do not yet configure browser push delivery.</p></>}
            {page === 'subscription' && <><div className="pulse-settings-hero"><span><Sparkles size={20}/> PULSE+</span><h2>More ways to stand out.</h2><p>Premium customization and identity verification designed for individuals, businesses and community institutions.</p></div><div className="pulse-settings-plan"><div><strong>PULSE+ Individual</strong><small>For creators and individuals</small></div><strong>KES 350 <small>/ month</small></strong><ul><li>Individual pulse-wave badge after eligibility review</li><li>Premium accent colors and extended creator tools</li><li>Longer video limits when enabled</li></ul><button className="pulse-settings-primary" onClick={()=>setPremiumPrompt(true)}>{isPulsePlus?'PULSE+ active':'Explore PULSE+ — KES 350/mo'}</button><small className="pulse-settings-note">Illustrative launch pricing. Checkout is not connected yet.</small></div><h3>Organization and public-interest verification</h3><div className="pulse-settings-tier-grid">{([{key:'business',name:'Business',price:'KES 1,500/mo',color:'#F59E0B',icon:Building2},{key:'pbo',name:'PBO / CBO',price:'Discounted verification',color:'#10B981',icon:Users},{key:'government',name:'Government',price:'No subscription fee',color:'#94A3B8',icon:Landmark}] as const).map(item=><button key={item.key} onClick={()=>{setApplicationTier(item.key);setPremiumPrompt(false);}} className={applicationTier===item.key?'selected':''}><item.icon size={20} color={item.color}/><strong>{item.name}</strong><small>{item.price}</small></button>)}</div><div className="pulse-settings-application"><h3>{applicationTier==='business'?'Business verification':applicationTier==='pbo'?'PBO / CBO verification':'Government / public official verification'}</h3><p>{applicationTier==='government'?'Official mandate and institutional identity checks are required.':applicationTier==='pbo'?'Registration evidence for a PBO, CBO, school or community initiative is required.':'Business registration and authorized representative details are required.'}</p><label>Organization / public identity name<input placeholder="Registered name" /></label><label>Registration or official reference<input placeholder="Registration number / mandate" /></label><label>Supporting document<input type="file" accept=".pdf,.jpg,.jpeg,.png" /></label><button className="pulse-settings-secondary" disabled>Submit verification application (backend pending)</button><small className="pulse-settings-note">Files are not uploaded or submitted in this preview. Secure document storage and reviewer workflows must be connected first.</small></div></>}
            {page === 'monetization' && <><div className="pulse-settings-hero"><span><Wallet size={20}/> CREATOR &amp; BUSINESS STUDIO</span><h2>Build your audience. Grow your work.</h2><p>One workspace for individual creators, publishers, businesses and community organizations. Monetization tools will unlock only when eligibility and payment systems are verified.</p></div><div className="pulse-settings-earnings"><small>Account earnings</small><strong>Not active yet</strong><span>No earnings balance is being reported because creator revenue products are not live.</span><button disabled>Withdraw via M-Pesa / Bank — unavailable</button></div><h3>Studio tools</h3><div className="pulse-settings-info-row"><span>Creator and page analytics</span><strong>Planned</strong></div><div className="pulse-settings-info-row"><span>Audience growth and engagement</span><strong>Planned</strong></div><div className="pulse-settings-info-row"><span>Sponsored posts and brand campaigns</span><strong>Not connected</strong></div><div className="pulse-settings-info-row"><span>Community promotions and paid listings</span><strong>Planned</strong></div><div className="pulse-settings-info-row"><span>Creator subscriptions and supporter tools</span><strong>Planned</strong></div><div className="pulse-settings-info-row"><span>Video gifts and revenue sharing</span><strong>Planned</strong></div><h3>Eligibility &amp; payouts</h3><div className="pulse-settings-info-row"><span>Creator eligibility</span><strong>Rules not published</strong></div><div className="pulse-settings-info-row"><span>Business / organization eligibility</span><strong>Review process required</strong></div><div className="pulse-settings-info-row"><span>M-Pesa and bank payouts</span><strong>Payment integration not connected</strong></div><div className="pulse-settings-info-row"><span>Tax, receipts and payout history</span><strong>Not available</strong></div><p className="pulse-settings-note">This is the planned studio structure, not a live revenue dashboard. No fake balances, estimated earnings or payout buttons are enabled. Launch requires server-authoritative eligibility, payment checkout, signed webhooks, reconciliation, fraud controls, tax records and verified payout destinations.</p></>}
            {page === 'chat' && <><h2>Chat &amp; Timeline</h2><div className="pulse-settings-control-row"><span><strong>Timeline autoplay</strong><small>Allow short videos to start automatically when visible in the video feed.</small></span>{toggle('Timeline autoplay',autoplayMedia,value=>{setAutoplayMedia(value);persistPreference({autoplayMedia:value});})}</div><div className="pulse-settings-control-row"><span><strong>Press Enter to send</strong><small>Send a chat message with Enter instead of using the send button.</small></span>{toggle('Press Enter to send',chatEnterToSend,value=>{setChatEnterToSend(value);persistPreference({chatEnterToSend:value});})}</div>{row('Chat appearance','Manage wallpaper and message bubbles',MessageCircle,()=>window.dispatchEvent(new CustomEvent('pulse:toast',{detail:'Open a conversation to customize its appearance'})))}<p className="pulse-settings-note">Timeline autoplay and Enter-to-send are saved to your account. Wallpaper and message-bubble appearance remain independently managed inside each conversation.</p></>}
            {page === 'appearance' && <><h2>Appearance</h2><p className="pulse-settings-intro">Choose a theme and accent that follow your account across devices.</p><div className="pulse-settings-theme-grid">{([{id:'pulse',name:'Pulse Navy',desc:'Deep navy default',Icon:Moon},{id:'dark',name:'Lights Out',desc:'Pure black OLED',Icon:Moon},{id:'light',name:'Light',desc:'Clean white',Icon:Sun},{id:'system',name:'System',desc:'Follow device setting',Icon:Settings2}] as const).map(item=><button key={item.id} className={theme===item.id?'selected':''} onClick={()=>{setTheme(item.id);persistPreference({theme:item.id});}}><span className={`pulse-theme-preview theme-${item.id}`}><item.Icon size={21}/></span><strong>{item.name}</strong><small>{item.desc}</small>{theme===item.id&&<Check size={16}/>}</button>)}</div><h3>Font style</h3><p className="pulse-settings-intro">Choose a typeface that feels right. All four fonts are free and use built-in device-compatible font stacks.</p><div className="pulse-settings-font-grid">{fontOptions.map(item=><button key={item.id} type="button" className={fontFamily===item.id?'selected':''} aria-pressed={fontFamily===item.id} onClick={()=>{setFontFamily(item.id);persistPreference({fontFamily:item.id});}}><strong style={{fontFamily:item.stack}}>Aa</strong><span><b>{item.name}</b><small>{item.sample}</small></span>{fontFamily===item.id&&<Check size={16}/>}</button>)}</div><h3>Accent colour</h3><p className="pulse-settings-intro">Choose your free PULSE Blue or Violet accent. PULSE+ colours are shown as previews.</p><div className="pulse-settings-accent-grid">{accents.map(item=><button key={item.value} type="button" className={accent===item.value?'selected':''} aria-label={item.premium&&!isPulsePlus?`${item.name}, PULSE+ preview`:`${item.name} accent`} onClick={()=>{if(item.premium&&!isPulsePlus){setPremiumPrompt(true);return;}setAccent(item.value);persistPreference({accent:item.value});}}><i style={{background:item.value}}/><span>{item.name}{item.value==='#3B82F6'?' · Original':''}</span>{item.premium&&!isPulsePlus?<LockKeyhole size={14}/>:accent===item.value?<Check size={15}/>:null}</button>)}</div></>}
            {page === 'accessibility' && <><h2>{translateSettingsLabel(locale, "Accessibility & languages")}</h2><div className="pulse-settings-control-row"><span><strong>{translateSettingsLabel(locale, 'Interface language')}</strong><small>{translateSettingsLabel(locale, 'Saved to your account; some screens still need translation.')}</small></span><select value={locale} onChange={event=>{const value=event.target.value as PulseGlobalPreferences['locale'];setLocale(value);persistPreference({locale:value});}}><option value="en">English</option><option value="sw">Kiswahili</option></select></div><div className="pulse-settings-control-row"><span><strong>{translateSettingsLabel(locale, 'Text size')}</strong><small>{translateSettingsLabel(locale, 'Adjust app-wide text scale.')}</small></span><input aria-label="Text size" type="range" min="0.85" max="1.5" step="0.05" value={fontScale} onChange={event=>{const value=Number(event.target.value);setFontScale(value);persistPreference({fontScale:value});}} /></div><div className="pulse-settings-control-row"><span><strong>{translateSettingsLabel(locale, 'High contrast')}</strong><small>{translateSettingsLabel(locale, 'Increase contrast for key interface elements.')}</small></span>{toggle('High contrast',highContrast,value=>{setHighContrast(value);persistPreference({highContrast:value});})}</div><div className="pulse-settings-control-row"><span><strong>{translateSettingsLabel(locale, 'Reduce motion')}</strong><small>{translateSettingsLabel(locale, 'Reduce non-essential interface animations.')}</small></span>{toggle('Reduce motion',reducedMotion,value=>{setReducedMotion(value);persistPreference({reducedMotion:value});})}</div><p className="pulse-settings-note">{translateSettingsLabel(locale, 'Kiswahili coverage is still being completed. These accessibility preferences are now persisted account-wide.')}</p></>}
            {page === 'storage' && <><h2>{translateSettingsLabel(locale, 'Storage & data')}</h2><div className="pulse-settings-control-row"><span><strong>{translateSettingsLabel(locale, 'Data Saver')}</strong><small>{translateSettingsLabel(locale, 'Reduce automatic playback and media preloading in the short-video feed.')}</small></span>{toggle('Data Saver',dataSaver,value=>{setDataSaver(value);persistPreference({dataSaver:value});})}</div><div className="pulse-settings-info-row"><span>{translateSettingsLabel(locale, 'Site storage used')}</span><strong>{cacheUsage}</strong></div><button className="pulse-settings-secondary" type="button" onClick={() => void clearAppCache()} disabled={clearingCache || !('caches' in window)}><Download size={16}/> {clearingCache ? translateSettingsLabel(locale, 'Clearing offline cache…') : translateSettingsLabel(locale, 'Clear offline app cache')}</button><p className="pulse-settings-note">{translateSettingsLabel(locale, 'This clears PULSE service-worker offline asset caches only. It does not delete account data, uploaded media or browser cookies.')}</p><div className="pulse-settings-info-row"><span>{translateSettingsLabel(locale, 'Video quality')}</span><strong>{translateSettingsLabel(locale, 'Automatic source quality')}</strong></div><p className="pulse-settings-note">{translateSettingsLabel(locale, 'Manual resolution selection is not supported by the current video delivery pipeline. Data Saver reduces preload and disables automatic playback.')}</p><div className="pulse-settings-export"><h3>{translateSettingsLabel(locale, 'Your account data')}</h3><p>{translateSettingsLabel(locale, 'Download a JSON copy of your profile, posts, messages, notifications, follows, saved items and account settings. Media files themselves are not bundled.')}</p><button className="pulse-settings-primary" type="button" onClick={() => void downloadAccountData()} disabled={exportingData || !userId}>{exportingData ? translateSettingsLabel(locale, 'Preparing your export…') : translateSettingsLabel(locale, 'Download my PULSE data')}</button></div></>}
          </div>
          {premiumPrompt && <div className="pulse-settings-modal-backdrop" onClick={()=>setPremiumPrompt(false)}><div className="pulse-settings-upgrade-modal" onClick={event=>event.stopPropagation()}><button className="pulse-settings-modal-close" onClick={()=>setPremiumPrompt(false)}><X size={19}/></button><Sparkles size={25}/><h3>Unlock PULSE+</h3><p>Premium accent colors and creator features are part of PULSE+ Individual.</p><strong>KES 350 / month</strong><small>Subscription checkout is not connected yet.</small><button className="pulse-settings-primary" onClick={()=>setPremiumPrompt(false)}>Got it</button></div></div>}
        </section>
      )}
    </div>
  );
}
