import { useEffect, useMemo, useState } from 'react';
import type { PulsePrivacyPreferences, PulseNotificationPreferences } from '../../lib/pulse-data';
import {
  ArrowLeft, Search, ChevronRight, UserRound, Shield, LockKeyhole, Bell,
  BadgeCheck, Wallet, MessageCircle, Palette, Accessibility, Database,
  Moon, Sun, Sparkles, Building2, Users, Landmark, Share2, X, Check,
  Gift, Megaphone, Languages, Download, Settings2, FileText,
} from 'lucide-react';

type SettingsPage = 'menu' | 'home' | 'account' | 'security' | 'privacy' | 'content' | 'parental' | 'activity' | 'help' | 'notifications' | 'subscription' | 'monetization' | 'chat' | 'appearance' | 'accessibility' | 'storage';

type Props = {
  open: boolean;
  onClose: () => void;
  username: string;
  email?: string | null;
  followerCount: number;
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
  { id: 'account', title: 'Account', detail: 'Your account information and profile', icon: UserRound, keywords: 'username email phone password personal business pbo' },
  { id: 'security', title: 'Security and access', detail: 'Login security and connected devices', icon: Shield, keywords: 'two factor 2fa sessions devices password' },
  { id: 'privacy', title: 'Privacy and safety', detail: 'Audience, tagging, mentions and safety', icon: LockKeyhole, keywords: 'discoverable dm direct messages read receipts blocked muted audience tagging mentions mute unblock' },
  { id: 'content', title: 'Content preferences', detail: 'Sensitive media, muted words and recommendations', icon: Palette, keywords: 'sensitive media hide content muted words topics recommendations' },
  { id: 'parental', title: 'Parental controls', detail: 'Age-appropriate safety and supervision', icon: Shield, keywords: 'parental supervision age restricted content safety' },
  { id: 'activity', title: 'Activity Center', detail: 'Your posts, replies and interactions', icon: Bell, keywords: 'activity posts replies likes reposts bookmarks visibility comment permissions' },
  { id: 'help', title: 'Help and legal', detail: 'Report a problem, guidelines and policies', icon: FileText, keywords: 'report problem community guidelines privacy policy terms help support' },
  { id: 'notifications', title: 'Notifications', detail: 'Choose what PULSE tells you about', icon: Bell, keywords: 'push alerts likes comments follows messages' },
  { id: 'subscription', title: 'Subscription & Badges', detail: 'PULSE+ plans and verification applications', icon: BadgeCheck, keywords: 'pulse plus verified verification business pbo government' },
  { id: 'monetization', title: 'Monetization', detail: 'Creator earnings and payout setup', icon: Wallet, keywords: 'creator earnings gifts sparks ads subscriptions mpesa bank' },
  { id: 'chat', title: 'Chat & Timeline', detail: 'Messaging and feed preferences', icon: MessageCircle, keywords: 'wallpaper autoplay timeline media' },
  { id: 'appearance', title: 'Appearance', detail: 'Themes and overlay colors', icon: Palette, keywords: 'theme dark light navy accent color' },
  { id: 'accessibility', title: 'Accessibility & Languages', detail: 'Language and display preferences', icon: Accessibility, keywords: 'english kiswahili language accessibility' },
  { id: 'storage', title: 'Storage and Data', detail: 'Manage mobile data and storage', icon: Database, keywords: 'data saver cache mobile bundles storage' },
];

const accents = [
  { name: 'Pulse Blue', value: '#3B82F6', premium: false },
  { name: 'Emerald', value: '#10B981', premium: true },
  { name: 'Royal Gold', value: '#F59E0B', premium: true },
  { name: 'Rose', value: '#F43F5E', premium: true },
  { name: 'Violet', value: '#8B5CF6', premium: true },
  { name: 'Cyan', value: '#06B6D4', premium: true },
];

function readPreference<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem('pulse-settings-' + key); return value ? JSON.parse(value) as T : fallback; }
  catch { return fallback; }
}

export default function SettingsHub(props: Props) {
  const { open, onClose, username, email, followerCount, discoverable, onDiscoverabilityChange, privacyPreferences, notificationPreferences, onPrivacyPreferenceChange, onNotificationPreferenceChange, onEditProfile, onOpenOrganizationWorkspace, isPlatformAdmin, shareUrl, isOwnProfile, onOpenVerificationQueue, onOpenActivityCenter } = props;
  const [page, setPage] = useState<SettingsPage>(() => {
    const path = window.location.pathname;
    if (path === '/settings') return 'home';
    if (path.startsWith('/settings/')) {
      const section = path.slice('/settings/'.length) as SettingsPage;
      return sections.some(item => item.id === section) ? section : 'home';
    }
    return 'menu';
  });
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState<'pulse' | 'dark' | 'light'>(() => readPreference('theme', 'pulse'));
  const [accent, setAccent] = useState(() => readPreference('accent', '#3B82F6'));
  const [isPulsePlus] = useState(() => readPreference('pulsePlus', false));
  const [language, setLanguage] = useState(() => readPreference('language', 'English'));
  const [dataSaver, setDataSaver] = useState(() => readPreference('dataSaver', false));
  const [autoPlay, setAutoPlay] = useState(() => readPreference('autoPlay', true));
  const [hideSensitiveMedia, setHideSensitiveMedia] = useState(() => readPreference('hideSensitiveMedia', true));
  const [premiumPrompt, setPremiumPrompt] = useState(false);
  const [applicationTier, setApplicationTier] = useState<'business' | 'pbo' | 'government'>('pbo');


  useEffect(() => {
    document.documentElement.dataset.pulseTheme = theme;
    document.documentElement.style.setProperty('--accent-primary', accent);
    localStorage.setItem('pulse-settings-theme', JSON.stringify(theme));
    localStorage.setItem('pulse-settings-accent', JSON.stringify(accent));
    localStorage.setItem('pulse-settings-pulsePlus', JSON.stringify(isPulsePlus));
    localStorage.setItem('pulse-settings-language', JSON.stringify(language));
    localStorage.setItem('pulse-settings-dataSaver', JSON.stringify(dataSaver));
    localStorage.setItem('pulse-settings-autoPlay', JSON.stringify(autoPlay));
    localStorage.setItem('pulse-settings-hideSensitiveMedia', JSON.stringify(hideSensitiveMedia));
  }, [open, theme, accent, isPulsePlus, language, dataSaver, autoPlay, hideSensitiveMedia]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { if (premiumPrompt) setPremiumPrompt(false); else onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, premiumPrompt, onClose]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? sections.filter(item => (item.title + ' ' + item.detail + ' ' + item.keywords).toLowerCase().includes(query)) : sections;
  }, [search]);

  if (!open) return null;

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
          {isOwnProfile && row('Monetization & Earnings', 'Creator tools and payout information', Wallet, () => navigate('monetization'))}
          {row('Share profile', 'Share your PULSE profile link', Share2, () => void shareProfile())}
        </section></>
      ) : (
        <section className="pulse-settings-screen">
          <header className="pulse-settings-header">
            <button className="pulse-settings-back" onClick={page === 'home' ? onClose : back} aria-label={page === 'home' ? 'Close settings' : 'Back'}><ArrowLeft size={21}/></button>
            <div className="pulse-settings-search"><Search size={18}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search settings" aria-label="Search settings" /></div>
            {search && <button className="pulse-settings-clear" onClick={() => setSearch('')} aria-label="Clear search"><X size={17}/></button>}
          </header>
          <div className="pulse-settings-scroll">
            {page === 'home' && (
              <>
                <div className="pulse-settings-account-summary"><div className="pulse-settings-account-avatar">{username.slice(0,1).toUpperCase() || 'P'}</div><div><strong>@{username}</strong><small>{email || 'Personal PULSE account'}</small></div><button onClick={onEditProfile}>Edit profile</button></div>
                <h2>Settings and privacy</h2>
                {filtered.length ? filtered.map(item => row(item.title, item.detail, item.icon, () => navigate(item.id), item.id === 'subscription' ? 'PULSE+' : undefined)) : <p className="pulse-settings-empty">No settings match “{search}”.</p>}
                {isPlatformAdmin && <div className="pulse-settings-admin-link">{row('Organization workspace', 'Manage your organization identity and team', Building2, onOpenOrganizationWorkspace)}{row('Verification review queue', 'Review pending PBO, CBO and business evidence', BadgeCheck, onOpenVerificationQueue)}</div>}
              </>
            )}
            {page === 'account' && <><h2>Account</h2><p className="pulse-settings-intro">Manage your PULSE identity and account type.</p><div className="pulse-settings-info-row"><span>Username</span><strong>@{username}</strong></div><div className="pulse-settings-info-row"><span>Email</span><strong>{email || 'Not added'}</strong></div>{row('Edit profile details', 'Name, username, bio and location', UserRound, onEditProfile)}<div className="pulse-settings-info-row"><span>Password</span><strong>Managed by sign-in provider</strong></div><button type="button" className="pulse-settings-secondary" disabled>Change password — secure re-authentication required</button><div className="pulse-settings-section-label">Account type</div><div className="pulse-settings-choice-list"><span>Personal <small>Current account type</small></span><span className="pulse-settings-soon">Business / PBO account setup is managed through organization onboarding</span>{row('Organization workspace', 'Create or manage a PBO, CBO or business profile', Building2, onOpenOrganizationWorkspace)}</div></>}
            {page === 'security' && <><h2>Security and access</h2><p className="pulse-settings-intro">Protect your account and review where you are signed in.</p>{row('Password and sign-in', 'Manage your authentication method', LockKeyhole, () => window.dispatchEvent(new CustomEvent('pulse:toast', {detail:'Use your sign-in provider to manage your password'})))}<div className="pulse-settings-info-row"><span>Two-factor authentication</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Active sessions</span><strong>This device</strong></div><p className="pulse-settings-note">Additional device/session management will be enabled with the secure account backend.</p></>}
            {page === 'privacy' && <><h2>Privacy and safety</h2><p className="pulse-settings-intro">These controls are saved to your account and enforced by PULSE.</p><div className="pulse-settings-control-row"><span><strong>Discoverable</strong><small>Allow members to find your public profile.</small></span>{toggle('Discoverability', discoverable, onDiscoverabilityChange)}</div><div className="pulse-settings-control-row"><span><strong>Allow direct messages</strong><small>When off, other members cannot start a new direct conversation or send messages to you.</small></span>{toggle('Direct messages', privacyPreferences.allowDirectMessages, value => onPrivacyPreferenceChange('allowDirectMessages', value))}</div><div className="pulse-settings-control-row"><span><strong>Read receipts</strong><small>When off, PULSE stops sharing your read position with conversation participants.</small></span>{toggle('Read receipts', privacyPreferences.readReceipts, value => onPrivacyPreferenceChange('readReceipts', value))}</div><div className="pulse-settings-info-row"><span>Tagging permissions</span><strong>Not yet connected</strong></div><div className="pulse-settings-info-row"><span>Post audience and comment permissions</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Muted and blocked accounts</span><strong>Blocked accounts are managed in account controls</strong></div><p className="pulse-settings-note">Changes apply to new message and read-receipt writes. Existing conversations remain visible in your inbox.</p></>}
            {page === 'content' && <><h2>Content preferences</h2><p className="pulse-settings-intro">Choose what you prefer to see across Explore and profile timelines.</p><div className="pulse-settings-control-row"><span><strong>Hide sensitive media by default</strong><small>Viewer preference on this device. Posts must also be labelled by their author and filtered by the feed.</small></span>{toggle('Hide sensitive media',hideSensitiveMedia,setHideSensitiveMedia)}</div><div className="pulse-settings-info-row"><span>Muted words and topics</span><strong>Not yet connected</strong></div><div className="pulse-settings-info-row"><span>Recommendation controls</span><strong>Not yet connected</strong></div><p className="pulse-settings-note">This preference is stored locally only. It does not yet filter server-delivered posts. Author sensitive-content labels still need to be added to the Create composer and post model.</p></>}
            {page === 'parental' && <><h2>Parental controls</h2><p className="pulse-settings-intro">PULSE takes age-appropriate safety seriously. Supervision controls require verified age handling, consent, and secure enforcement.</p><div className="pulse-settings-hero"><span><Shield size={19}/> Safety first</span><h2>Supervision is not enabled yet.</h2><p>We will not show pretend parental controls. Age-aware content restrictions, supervised account linking, and interaction limits will appear here only after the required backend and consent flows are ready.</p></div><div className="pulse-settings-info-row"><span>Supervised accounts</span><strong>Not available</strong></div><div className="pulse-settings-info-row"><span>Age-based content limits</span><strong>Not available</strong></div><div className="pulse-settings-info-row"><span>Parent or guardian approval</span><strong>Not available</strong></div></>}
            {page === 'activity' && <><h2>Activity Center</h2><p className="pulse-settings-intro">Review what you have shared and how people interact with your account.</p>{row('Open Activity', 'Notifications, follows and recent interactions', Bell, onOpenActivityCenter)}<div className="pulse-settings-info-row"><span>Post visibility controls</span><strong>Available only where post data supports them</strong></div><div className="pulse-settings-info-row"><span>Comment permissions</span><strong>Not yet available as a profile-wide control</strong></div><p className="pulse-settings-note">The Activity tab currently provides the existing activity feed. A complete personal activity archive for posts, replies, likes, reposts and bookmarks requires additional data queries and is not claimed as complete in this milestone.</p></>}
            {page === 'help' && <><h2>Help and legal</h2><p className="pulse-settings-intro">Find support and understand the standards that keep PULSE safe.</p><div className="pulse-settings-info-row"><span>Report a problem</span><strong>Support destination not configured</strong></div><div className="pulse-settings-info-row"><span>Community Guidelines</span><strong>Publication pending</strong></div><div className="pulse-settings-info-row"><span>Privacy Policy</span><strong>Publication pending</strong></div><div className="pulse-settings-info-row"><span>Terms of Service</span><strong>Publication pending</strong></div><p className="pulse-settings-note">These entries remain non-clickable until official PULSE support and legal-policy destinations are published. We should not invent policy URLs or display placeholder policies as legal documents.</p></>}
            {page === 'notifications' && <><h2>Notifications</h2><p className="pulse-settings-intro">Choose which in-app activity records PULSE creates for your account.</p>{([{name:'Likes and reactions',key:'likes'},{name:'Comments and replies',key:'comments'},{name:'New followers',key:'follows'},{name:'Mentions',key:'mentions'},{name:'Reposts',key:'reposts'}] as const).map(item=><div className="pulse-settings-control-row" key={item.key}><span><strong>{item.name}</strong><small>Saved to your account and enforced when new Activity records are created.</small></span>{toggle(item.name, notificationPreferences[item.key], value=>onNotificationPreferenceChange(item.key,value))}</div>)}<div className="pulse-settings-info-row"><span>Push notifications</span><strong>Not yet available</strong></div><div className="pulse-settings-info-row"><span>Direct-message alerts</span><strong>Not yet available</strong></div><p className="pulse-settings-note">These preferences control new in-app Activity records. They do not yet configure browser push delivery.</p></>}
            {page === 'subscription' && <><div className="pulse-settings-hero"><span><Sparkles size={20}/> PULSE+</span><h2>More ways to stand out.</h2><p>Premium customization and identity verification designed for individuals, businesses and community institutions.</p></div><div className="pulse-settings-plan"><div><strong>PULSE+ Individual</strong><small>For creators and individuals</small></div><strong>KES 350 <small>/ month</small></strong><ul><li>Individual pulse-wave badge after eligibility review</li><li>Premium accent colors and extended creator tools</li><li>Longer video limits when enabled</li></ul><button className="pulse-settings-primary" onClick={()=>setPremiumPrompt(true)}>{isPulsePlus?'PULSE+ active':'Explore PULSE+ — KES 350/mo'}</button><small className="pulse-settings-note">Illustrative launch pricing. Checkout is not connected yet.</small></div><h3>Organization and public-interest verification</h3><div className="pulse-settings-tier-grid">{([{key:'business',name:'Business',price:'KES 1,500/mo',color:'#F59E0B',icon:Building2},{key:'pbo',name:'PBO / CBO',price:'Discounted verification',color:'#10B981',icon:Users},{key:'government',name:'Government',price:'No subscription fee',color:'#94A3B8',icon:Landmark}] as const).map(item=><button key={item.key} onClick={()=>{setApplicationTier(item.key);setPremiumPrompt(false);}} className={applicationTier===item.key?'selected':''}><item.icon size={20} color={item.color}/><strong>{item.name}</strong><small>{item.price}</small></button>)}</div><div className="pulse-settings-application"><h3>{applicationTier==='business'?'Business verification':applicationTier==='pbo'?'PBO / CBO verification':'Government / public official verification'}</h3><p>{applicationTier==='government'?'Official mandate and institutional identity checks are required.':applicationTier==='pbo'?'Registration evidence for a PBO, CBO, school or community initiative is required.':'Business registration and authorized representative details are required.'}</p><label>Organization / public identity name<input placeholder="Registered name" /></label><label>Registration or official reference<input placeholder="Registration number / mandate" /></label><label>Supporting document<input type="file" accept=".pdf,.jpg,.jpeg,.png" /></label><button className="pulse-settings-secondary" disabled>Submit verification application (backend pending)</button><small className="pulse-settings-note">Files are not uploaded or submitted in this preview. Secure document storage and reviewer workflows must be connected first.</small></div></>}
            {page === 'monetization' && <><div className="pulse-settings-earnings"><small>Estimated available balance</small><strong>KES 0.00</strong><span>Creator payouts are not enabled yet.</span><button disabled>Withdraw via M-Pesa / Bank</button></div><h2>Creator monetization</h2><p className="pulse-settings-intro">Revenue tools planned for the PULSE creator ecosystem.</p>{row('Pulse Sparks & Video Gifts','Fans send virtual gifts on posts and short videos',Gift,()=>{})}{row('Creator Subscriptions','Offer exclusive content to supporters',Users,()=>{})}{row('Explore Ad Revenue Share','Eligibility and revenue reporting',Megaphone,()=>{})}{row('Brand & Community Partnerships','Connect with organizations and local brands',Building2,()=>{})}<div className="pulse-settings-eligibility"><strong>Explore revenue share — eligibility preview</strong><div><span>Followers</span><b>{followerCount.toLocaleString()} / 500</b></div><div className="pulse-settings-progress"><i style={{width:`${Math.min(100,followerCount/5)}%`}}/></div><small>Additional view thresholds and verification requirements will be evaluated by the server when monetization launches.</small></div><p className="pulse-settings-note">No earnings are being calculated and no payouts can be requested until payment, tax, fraud and eligibility services are implemented.</p></>}
            {page === 'chat' && <><h2>Chat & Timeline</h2><div className="pulse-settings-control-row"><span><strong>Media auto-play</strong><small>Automatically play videos in feeds.</small></span>{toggle('Media auto-play',autoPlay,setAutoPlay)}</div>{row('Chat appearance','Manage wallpaper and message bubbles',MessageCircle,()=>window.dispatchEvent(new CustomEvent('pulse:toast',{detail:'Open a conversation to customize its appearance'})))}<p className="pulse-settings-note">Chat wallpaper preferences remain available inside each conversation.</p></>}
            {page === 'appearance' && <><h2>Appearance</h2><p className="pulse-settings-intro">Choose how PULSE looks on this device.</p><div className="pulse-settings-theme-grid">{([{id:'pulse',name:'Pulse Navy',desc:'Deep navy default',Icon:Moon},{id:'dark',name:'Lights Out',desc:'Pure black OLED',Icon:Moon},{id:'light',name:'Light',desc:'Clean white',Icon:Sun}] as const).map(item=><button key={item.id} className={theme===item.id?'selected':''} onClick={()=>setTheme(item.id)}><span className={`pulse-theme-preview theme-${item.id}`}><item.Icon size={21}/></span><strong>{item.name}</strong><small>{item.desc}</small>{theme===item.id&&<Check size={16}/>}</button>)}</div><h3>Overlay colors</h3><p className="pulse-settings-intro">Pulse Blue is free. Other colors are included with PULSE+.</p><div className="pulse-settings-accent-grid">{accents.map(item=><button key={item.value} className={accent===item.value?'selected':''} onClick={()=>{if(item.premium&&!isPulsePlus){setPremiumPrompt(true);return;}setAccent(item.value);}}><i style={{background:item.value}}/><span>{item.name}</span>{item.premium&&!isPulsePlus?<LockKeyhole size={14}/>:accent===item.value?<Check size={15}/>:null}</button>)}</div></>}
            {page === 'accessibility' && <><h2>Accessibility & Languages</h2><div className="pulse-settings-info-row"><span>App language</span><strong>{language}</strong></div><div className="pulse-settings-language">{['English','Kiswahili'].map(item=><button key={item} className={language===item?'selected':''} onClick={()=>setLanguage(item)}><Languages size={17}/>{item}{language===item&&<Check size={16}/>}</button>)}</div><p className="pulse-settings-note">Language preference is saved on this device. Full interface translation will roll out with the localization release.</p></>}
            {page === 'storage' && <><h2>Storage and Data</h2><div className="pulse-settings-control-row"><span><strong>Data Saver</strong><small>Reduce media loading and autoplay on mobile bundles.</small></span>{toggle('Data saver',dataSaver,setDataSaver)}</div><div className="pulse-settings-info-row"><span>Media quality</span><strong>{dataSaver?'Data saver':'Standard'}</strong></div><button className="pulse-settings-secondary" disabled><Download size={16}/> Clear cached media (not available yet)</button><p className="pulse-settings-note">Data Saver preference is stored locally; media delivery optimization will be connected in a follow-up.</p></>}
          </div>
          {premiumPrompt && <div className="pulse-settings-modal-backdrop" onClick={()=>setPremiumPrompt(false)}><div className="pulse-settings-upgrade-modal" onClick={event=>event.stopPropagation()}><button className="pulse-settings-modal-close" onClick={()=>setPremiumPrompt(false)}><X size={19}/></button><Sparkles size={25}/><h3>Unlock PULSE+</h3><p>Premium accent colors and creator features are part of PULSE+ Individual.</p><strong>KES 350 / month</strong><small>Subscription checkout is not connected yet.</small><button className="pulse-settings-primary" onClick={()=>setPremiumPrompt(false)}>Got it</button></div></div>}
        </section>
      )}
    </div>
  );
}
