import type { PulseGlobalPreferences } from '../features/settings/preferences';

const SW: Record<string, string> = {
  'Profiles & Pages':'Wasifu na Kurasa',
  'Personal identity, creator profile and organization pages':'Utambulisho binafsi, wasifu wa mtayarishi na kurasa za mashirika',
  'Security & access':'Usalama na ufikiaji',
  'Login security and connected devices':'Usalama wa kuingia na vifaa vilivyounganishwa',
  'Privacy & safety':'Faragha na usalama',
  'Audience, tagging, mentions and safety':'Watazamaji, kuweka lebo, kutajwa na usalama',
  'Content preferences':'Mapendeleo ya maudhui',
  'Sensitive media, muted words and recommendations':'Maudhui nyeti, maneno yaliyonyamazishwa na mapendekezo',
  'Activity Center':'Kituo cha shughuli',
  'Your posts, replies and interactions':'Machapisho, majibu na mwingiliano wako',
  'Notifications':'Arifa',
  'Choose what PULSE tells you about':'Chagua arifa unazopokea kutoka PULSE',
  'Subscription & badges':'Usajili na beji',
  'PULSE+ plans and verification applications':'Mipango ya PULSE+ na maombi ya uthibitishaji',
  'Creator & Business Studio':'Studio ya Watayarishi na Biashara',
  'Creator tools, business growth, analytics and monetization':'Zana za watayarishi, ukuaji wa biashara, takwimu na mapato',
  'Chat & Timeline':'Gumzo na Mtiririko',
  'Messaging and feed preferences':'Mapendeleo ya ujumbe na mtiririko',
  'Appearance':'Mwonekano',
  'Themes and overlay colors':'Mandhari na rangi za kiolesura',
  'Accessibility & languages':'Ufikivu na lugha',
  'Language and display preferences':'Mapendeleo ya lugha na mwonekano',
  'Storage & data':'Hifadhi na data',
  'Manage mobile data and storage':'Dhibiti data ya simu na hifadhi',
  'Settings & Privacy':'Mipangilio na Faragha',
  'Search settings':'Tafuta mipangilio',
  'Interface language':'Lugha ya kiolesura',
  'Saved to your account; some screens still need translation.':'Huhifadhiwa kwenye akaunti yako; baadhi ya skrini bado zinahitaji kutafsiriwa.',
  'Text size':'Ukubwa wa maandishi',
  'Adjust app-wide text scale.':'Rekebisha ukubwa wa maandishi katika programu nzima.',
  'High contrast':'Tofauti kubwa ya rangi',
  'Increase contrast for key interface elements.':'Ongeza tofauti ya rangi kwa vipengele muhimu.',
  'Reduce motion':'Punguza mjongeo',
  'Reduce non-essential interface animations.':'Punguza uhuishaji usio wa lazima.',
  'Kiswahili coverage is still being completed. These accessibility preferences are now persisted account-wide.':'Tafsiri ya Kiswahili inaendelea kukamilishwa. Mapendeleo haya ya ufikivu sasa huhifadhiwa kwenye akaunti yako.',
};

export function translateSettingsLabel(locale: PulseGlobalPreferences['locale'], value: string): string {
  return locale === 'sw' ? (SW[value] ?? value) : value;
}
