/**
 * Interface text.
 *
 * Every screen writes English as the source string and passes the Amharic copy
 * inline (`lab('Save', 'አስቀምጥ')`). The English string doubles as the key of the
 * interface dictionary:
 *
 *   `Translation(entity="ui", object_id=<UiString.id>, field="text")`
 *
 * The workspace bootstrap ships that table, `runtime.ts` holds it, and
 * `translate()` reads it first — so an administrator can translate any label
 * on any page, add a language as a new column, and nothing needs a redeploy.
 *
 * Fallbacks, in order: stored interface copy -> inline Amharic -> `STATIC_TEXT`
 * (the Afaan Oromoo dictionary below) -> the English source. Never a blank cell.
 *
 * To ship a new language without database copy yet:
 *   1. append a row to `LANGUAGES` (or insert a row in the `Language` table),
 *   2. add its dictionary to `STATIC_TEXT`,
 *   3. fill the rest from the Languages tab.
 */

import { interfaceCopy } from './runtime'

export { interfaceCopySize, setInterfaceCopy } from './runtime'

export type BaseLocale = 'en' | 'am' | 'om'
/** Any language code. New codes render English until their dictionary is filled. */
export type Locale = BaseLocale | (string & {})

export type LanguageInfo = {
  code: string
  name: string
  native: string
  is_default: boolean
  is_active: boolean
}

/**
 * Static registry. The backend `Language` table can add or disable languages at
 * runtime; the app falls back to this list when the API is unreachable.
 */
export const LANGUAGES: LanguageInfo[] = [
  { code: 'am', name: 'Amharic', native: 'አማርኛ', is_default: true, is_active: true },
  { code: 'en', name: 'English', native: 'English', is_default: false, is_active: true },
  { code: 'om', name: 'Afaan Oromoo', native: 'Afaan Oromoo', is_default: false, is_active: true },
]

/** Afaan Oromoo copy, keyed by the English source string. */
export const OM_TEXT: Record<string, string> = {
  '1 · An office submits a week': '1 · Waajjirri torban galcha',
  '2 · It lands in this queue': '2 · Gara tarreeffama kanaatti dhufa',
  '3 · Approve locks the numbers': '3 · Mirkaneessuun lakkoofsota cufa',
  '4 · Return reopens the draft': "4 · Deebisuun qophii irra deebi'ee bana",
  'A reason is required. The office fixes the numbers and submits again.':
    "Sababni barbaachisa. Waajjirri lakkoofsota sirreessee irra deebi'ee galcha.",
  'A short glossary of the trail': 'Ibsa gabaabaa galmee kanaaf',
  'Account is active': 'Herregaan sochii qaba',
  'Account is active (can sign in)': "Herregaan sochii qaba (seenuu danda'a)",
  'Account is locked': 'Herrega cufameera',
  'Accountability · every request is recorded': 'Itti gaafatamummaa · gaaffiin hundi galmeeffama',
  'Action item': 'Gocha',
  actions: 'gochaawwan',
  actual: 'dhugaa',
  'Activate user': 'Fayyadamaa sochoosi',
  Active: 'Sochii qaba',
  'Active week': 'Torban sochii qabu',
  Add: 'Dabali',
  'Add a short reason so the office knows what to fix.':
    'Sababa gabaabaa dabali, waajjirri maal sirreessuu qabu akka beeku.',
  'Add an office': 'Waajjira dabali',
  'Add job': 'Hojii dabali',
  'Add job to this outcome': 'Kaayyoo kanaaf hojii dabali',
  'Add new user': 'Fayyadamaa haaraa dabali',
  'Add Office': 'Waajjira dabali',
  'Add office to this cluster': 'Kilastara kanaaf waajjira dabali',
  'Add outcome': 'Kaayyoo dabali',
  'Add outcome / goal': 'Kaayyoo dabali',
  'Add user': 'Fayyadamaa dabali',
  'Adding…': 'Dabalaa jira…',
  After: 'Booda',
  All: 'Hunda',
  'All areas': 'Bakkeewwan hunda',
  'all clusters': 'kilastaroota hunda',
  'All granted': 'Hundi kennameera',
  'All offices': 'Waajjirootni hunda',
  'Already decided': "Dursee murtaa'e",
  'Amharic name': 'Maqaa Amaariffa',
  'Amharic title': 'Mata duree Amaariffa',
  'Amharic title…': 'Mata duree Amaariffa…',
  Anonymous: 'Maqaa hin qabu',
  'Any office': 'Waajjira kamiyyuu',
  'Any role': 'Gahee kamiyyuu',
  'Any time': 'Yeroo kamiyyuu',
  Approvals: 'Mirkaneessaa',
  Approve: 'Mirkaneessi',
  'Approve and lock this row': 'Tarree kana mirkaneessii cufi',
  Approved: 'Mirkaneeffame',
  'Approved and returned submissions stay listed here with who decided and when.':
    "Galchawwan mirkaneeffamanii fi deebi'an eenyu yeroo kamiin murteesse waliin asitti turu.",
  Area: 'Bakka',
  'Ask an administrator to unlock it if you cannot wait.':
    "Yoo eeguu hin dandeenye bulchaa akka banaa godhu gaafadhu.",
  'Assignments are hidden': 'Ramaddiin dhokataa dha',
  'attempts left before the account locks': 'yaalii cufamuutti dura hafan',
  '1 attempt left before the account locks.': 'Yaalii tokko cufamuutti dura hafa.',
  'At risk': 'Balaa irra',
  'Audit log': "Galmee sakatta'aa",
  Before: 'Dura',
  'Blank (configure rules from scratch)': 'Duwwaa (seera jalqaba irraa qindeessi)',
  'Can decide': "Murteessuu danda'a",
  Cancel: 'Haqi',
  "Cannot delete this role": "Gahee kana haquu hin danda'u",
  Capabilities: 'Dandeettiiwwan',
  Change: 'Jijjiiri',
  'Check the username and password and try again.':
    "Maqaa fayyadamaa fi jecha darbii ilaaliitii irra deebi'ii yaali.",
  Checked: 'Mallattoofame',
  clean: 'qulqulluu',
  Clear: 'Haqi',
  'Clear filters': 'Calaltuu haqi',
  Close: 'Cufi',
  'Close and lock': 'Cufii cufaa dhaabi',
  'Close this week early': 'Torban kana duraan cufi',
  Closes: 'Cufa',
  closed: 'cufame',
  'Closing date': 'Guyyaa cufinsaa',
  'Closing date and deadline': 'Guyyaa cufinsaa fi guyyaa dhumaa',
  Cluster: 'Kilastara',
  'Cluster access': 'Argannoo kilastaraa',
  'Cluster name': 'Maqaa kilastaraa',
  'Cluster Name (Amharic)': 'Maqaa kilastaraa (Amaariffa)',
  'Cluster Name (English) *': 'Maqaa kilastaraa (Ingiliffa) *',
  'Cluster progress': 'Adeemsa kilastaraa',
  'Cluster…': 'Kilastara…',
  Clusters: 'Kilastaroota',
  'Clusters group related offices together in the plan.':
    'Kilastarootni waajjirootni walitti dhufeenya qaban karoora keessatti walitti qabu.',
  'Code (optional)': 'Koodii (dirqama miti)',
  'Code · eg. G-WTR': 'Koodii · fak. G-WTR',
  'Code · HECTARE': 'Koodii · HEKTARA',
  'Code · WTR': 'Koodii · WTR',
  'Completion trend': 'Adeemsa xumuraa',
  'Confirm delete': 'Haqamuu mirkaneessi',
  'Continue execution': 'Raawwii itti fufi',
  'Create a new cluster': 'Kilastara haaraa uumi',
  'Create a new metric unit': 'Safartuu haaraa uumi',
  'Create a role': 'Gahee uumi',
  'Create an account and assign workspace role and scope.':
    'Herrega uumii gahee fi daangaa hojii ramadi.',
  'Create Cluster': 'Kilastara uumi',
  'Create Metric': 'Safartuu uumi',
  'Create New Cluster': 'Kilastara haaraa uumi',
  'Create New Metric Unit': 'Safartuu haaraa uumi',
  'Create new role': 'Gahee haaraa uumi',
  'Create role': 'Gahee uumi',
  'Create user': 'Fayyadamaa uumi',
  'Creating…': 'Uumaa jira…',
  'Current cycle': 'Marsaa ammaa',
  'Custom role': 'Gahee adda',
  Cycle: 'Marsaa',
  Dates: 'Guyyoota',
  'Deactivate user': 'Fayyadamaa dhaabi',
  Deadline: 'Guyyaa dhumaa',
  decisions: 'murtiiwwan',
  'Define a custom role with scoped permissions.':
    'Gahee adda daangaa hayyamaa waliin ibsi.',
  Delete: 'Haqi',
  'Delete account': 'Herrega haqi',
  'Delete cluster': 'Kilastara haqi',
  'Delete metric': 'Safartuu haqi',
  'Delete office': 'Waajjira haqi',
  'Delete outcome': 'Kaayyoo haqi',
  'Delete role': 'Gahee haqi',
  'Delete user': 'Fayyadamaa haqi',
  'Delete user account': 'Herrega fayyadamaa haqi',
  'Deleting…': 'Haqaa jira…',
  'Demo accounts — click to fill': 'Herrega yaalii — guutuuf tuqi',
  'Describe responsibilities of this role…': 'Itti gaafatamummaa gahee kanaa ibsi…',
  Description: 'Ibsa',
  Discard: 'Tuffi',
  'Discard all': 'Hunda tuffi',
  'Discard this change': 'Jijjiirama kana tuffi',
  'Display Color Accent': 'Halluu agarsiisaa',
  'Display Label *': 'Mallattoo agarsiisaa *',
  'distinct actors in this view': "hojjattoota adda ta'an ilaalcha kana keessatti",
  'Done managing': 'Bulchuu xumure',
  Draft: 'Qophii',
  'Drafts in an open week become submissions with the author and time attached.':
    "Qophiin torban banaa keessa jiru galchawwan ta'ee barreessaa fi yeroo waliin galmeeffama.",
  'drafts in the open week': 'qophiiwwan torban banaa keessatti',
  Edit: 'Gulaali',
  'Edit goal details': 'Ibsa kaayyoo gulaali',
  'Edit mode active': 'Haalli gulaalii sochii qaba',
  'Edit Outcome / Goal': 'Kaayyoo gulaali',
  'Edit role': 'Gahee gulaali',
  'Edit role details': 'Ibsa gahee gulaali',
  'Edit user': 'Fayyadamaa gulaali',
  'Edit user details': 'Ibsa fayyadamaa gulaali',
  'Enter your username and password.': 'Maqaa fayyadamaa fi jecha darbii galchi.',
  'eg. Infrastructure Cluster': "fak. Kilastara Bu'uuraa",
  Email: 'Imeelii',
  Enabled: 'Dandeessifame',
  Entries: 'Seensa',
  Event: 'Taatee',
  events: 'taateewwan',
  'Events per person': 'Taateewwan nama tokkoon',
  'events since midnight': 'taateewwan halkan walakkaa irraa',
  "Every assignment is saved": "Ramaddiin hundi olkaa'ama",
  'Every menu item is granted by a role rule, not by a flag.':
    'Wantaan baafataa hundi seera gaheetiin kenname, mallattoon miti.',
  Everyone: 'Hunda',
  'Everything on screen is saved.': "Wanti screen irra jiru hundi olkaa'ameera.",
  "Everything saved": "Hundi olkaa'ame",
  'Explain the variance…': 'Garaagarummaa ibsi…',
  'Export CSV': 'CSV baasi',
  'Failed sign-ins': 'Seensa hin milkoofne',
  Field: 'Dirree',
  Filter: 'Calaltuu',
  filtered: 'calalame',
  'Find a person…': 'Nama barbaadi…',
  'Find a role…': 'Gahee barbaadi…',
  'Find an action…': 'Gocha barbaadi…',
  'Full name': 'Maqaa guutuu',
  'Full name *': 'Maqaa guutuu *',
  Generate: 'Uumi',
  Goal: 'Kaayyoo',
  'Goals & outcomes': 'Kaayyoo fi galmoota',
  'Grant all': 'Hunda kenni',
  'Grant permission': 'Hayyama kenni',
  'Grant this whole area': 'Bakka kana guutuu kenni',
  granted: 'kenname',
  'How to request access': 'Akkaataa argannoo gaafachuu',
  'Immutable by design': 'Akkaataa uumaan hin jijjiiramu',
  'In review': 'Gamaggama keessa',
  Inactive: 'Sochii hin qabu',
  Initials: 'Qubee jalqabaa',
  'Initials (max 4)': 'Qubee jalqabaa (hangafaa 4)',
  Job: 'Hojii',
  'Job / Action to do *': 'Hojii / Gocha raawwatamu *',
  jobs: 'hojiiwwan',
  'Jump to the open week': 'Torban banaatti darbi',
  'Label · Hectares': 'Mallattoo · Heektaara',
  Lagging: 'Duubatti hafe',
  locked: 'cufameera',
  Locked: 'Cufameera',
  'Locked after too many wrong passwords. Unlocking clears the wait.':
    'Jecha darbii dogoggoraa hedduu booda cufame. Banuun yeroo eeguu haqa.',
  'Last 24 hours': "Sa'aatii 24 darban",
  'Last 30 days': 'Guyyoota 30 darban',
  'Last 7 days': 'Guyyoota 7 darban',
  'Latest (most recent week value)': 'Haaraa (gatii torban dhiyeenyaa)',
  'Leave blank to keep current password': 'Jecha darbii ammaa eeguuf duwwaa dhiisi',
  Lock: 'Cufaa',
  'Lock stops every role': 'Cufaan gahee hunda dhaaba',
  'Manage in place': 'Achumaan bulchi',
  'matching the current filters': 'calaltuu ammaa waliin wal simu',
  members: 'miseensota',
  Metric: 'Safartuu',
  'Metric Code *': 'Koodii safartuu *',
  minutes: 'daqiiqaa',
  Month: "Ji'a",
  'Most active': "Baay'ee socho'aa",
  'My cluster': 'Kilastara koo',
  'My office': 'Waajjira koo',
  'Needs attention': 'Xiyyeeffannoo barbaada',
  'New cluster': 'Kilastara haaraa',
  'New metric': 'Safartuu haaraa',
  'New metrics appear in unit selectors across all jobs.':
    "Safartuun haaraan filannoo safartuu hojii hunda keessatti mul'ata.",
  'New Office in': 'Waajjira haaraa keessatti',
  'New Outcome for': 'Kaayyoo haaraa kan',
  'New role': 'Gahee haaraa',
  'Next page': 'Fuula itti aanu',
  note: 'yaadannoo',
  'No action matches that search.': 'Barbaachisni sun gocha kamiyyuu waliin hin simu.',
  'No actions match this view. Adjust the filters.':
    'Ilaalcha kanaan gochi hin simu. Calaltuu sirreessi.',
  'No actions planned yet.': 'Ammaaf gochi hin karoorfamne.',
  'No actions under this outcome yet.': 'Kaayyoo kana jalatti gochi hin jiru.',
  'No clusters yet': 'Ammaaf kilastarri hin jiru',
  'No decisions recorded yet': 'Ammaaf murtiin hin galmeeffamne',
  'No office': 'Waajjira hin jiru',
  'No offices in this cluster yet.': 'Kilastara kana keessa ammaaf waajjirri hin jiru.',
  'No role': 'Gahee hin jiru',
  'No role matches that search.': 'Barbaachisni sun gahee waliin hin simu.',
  "No roles are visible to your account.": "Herrega keetiif gaheen mul'atu hin jiru.",
  'No specific office (Bureau level)': "Waajjira murtaa'e hin jiru (sadarkaa biiroo)",
  'No writes in this window.': 'Yeroo kana keessatti barreeffamni hin jiru.',
  'Nobody acted in this window.': 'Yeroo kana keessatti namni hojii hin hojjetne.',
  'Nobody can edit it now.': "Amma namni kamiyyuu gulaaluu hin danda'u.",
  'Not granted': 'Hin kennamne',
  'Nothing changed.': 'Homtuu hin jijjiiramne.',
  'Nothing is waiting for review': 'Wanti gamaggama eegu hin jiru',
  of: 'keessaa',
  'of the quarter plan': 'karoora kurmaanaa keessaa',
  Office: 'Waajjira',
  'Office filter': 'Calaltuu waajjiraa',
  'Office name': 'Maqaa waajjiraa',
  'Office Name (Amharic)': 'Maqaa waajjiraa (Amaariffa)',
  'Office Name (English) *': 'Maqaa waajjiraa (Ingiliffa) *',
  'office(s)': 'waajjira(oota)',
  'Office…': 'Waajjira…',
  offices: 'waajjirootni',
  'On track': 'Karaa irra',
  'One open week at a time': 'Yeroo tokko torban banaa tokko',
  'Only me': 'Ana qofa',
  'Only offices inside your scope appear, so you never review outside your responsibility.':
    "Waajjirootni daangaa kee keessa jiran qofa mul'atu, kanaaf itti gaafatamummaa kee ala hin gamaggamtu.",
  'opened early for input': 'galchaaf dursee baname',
  'Open early': 'Dursee bani',
  'Open now': 'Amma banaa',
  Closed: 'Cufame',
  Upcoming: 'Dhufaa jira',
  'Open this week early': 'Torban kana dursee bani',
  'Opening date': 'Guyyaa baninsaa',
  Opens: 'Bana',
  'Goal title': 'Mata duree kaayyoo',
  'Goal Title (Amharic)': 'Mata duree kaayyoo (Amaariffa)',
  'Goal Title (English)': 'Mata duree kaayyoo (Ingiliffa)',
  'Goal Title (English) *': 'Mata duree kaayyoo (Ingiliffa) *',
  'Goal title…': 'Mata duree kaayyoo…',
  '90-Day plan': 'Karoora Guyyaa 90',
  'Submit plan': 'Karoora Galchi',
  'Plan locked': 'Karoorri Cufameera',
  'Request revision': 'Fooyya\'iinsa Gaafadhu',
  'Add Row': 'Dabali',
  Vision: 'Mul\'ata',
  Overall: 'Waliigala',
  Overview: 'Ilaalcha waliigalaa',
  'Pace forecast': 'Tilmaama saffisaa',
  Page: 'Fuula',
  Pagination: 'Fuula fuulaan',
  Password: 'Jecha darbii',
  'Password *': 'Jecha darbii *',
  'Password for every demo account is': 'Jechi darbii herrega yaalii hundaa',
  People: 'Namoota',
  'People & assignments': 'Namoota fi ramaddii',
  'People involved': 'Namoota hirmaatan',
  'permission areas': 'bakkeewwan hayyamaa',
  'Permission rules': 'Seerota hayyamaa',
  'Permission-based pages': "Fuulota hayyama irratti hundaa'an",
  Person: 'Nama',
  'Planning & weekly execution': 'Karoora fi raawwii torbanii',
  'Previous page': 'Fuula duraa',
  'Previous week': 'Torban duraa',
  'Quarter Aggregation Type': 'Gosa walitti qabaa kurmaanaa',
  'Quarter plan': 'Karoora kurmaanaa',
  'Read only': 'Dubbisuu qofa',
  'Reading the queue…': 'Tarreeffama dubbisaa jira…',
  'Reading the trail…': 'Galmee dubbisaa jira…',
  'Reason for returning': 'Sababa deebisuu',
  'Recent decisions': 'Murtiiwwan dhiyeenyaa',
  Recorded: 'Galmeeffame',
  'Recorded events': 'Taateewwan galmeeffaman',
  Refresh: 'Haaromsi',
  'Regional Planning Bureau': 'Biiroo Karoora Naannoo',
  'reopened for input': "galchaaf irra deebi'ame baname",
  Reopen: "Irra deebi'ii bani",
  'Reopen this week for input': "Torban kana galchaaaf irra deebi'ii bani",
  Reported: 'Gabaafame',
  'Reporting calendar · opens, closes, locks': 'Kaleendarii gabaasaa · banuu, cufuu, cufaa',
  'Reporting weeks': 'Torbanoota gabaasaa',
  Reports: 'Gabaasa',
  'Reports & export': 'Gabaasa fi baasii',
  Reset: "Irra deebi'ii qindeessi",
  'Reset password': 'Jecha darbii haaromsi',
  Return: 'Deebisi',
  Returned: "Deebi'e",
  'Review queue': 'Tarreeffama gamaggamaa',
  'Reviewer note': 'Yaadannoo gamaggamaa',
  'Revoke permission': 'Hayyama haqi',
  'Revoke this whole area': 'Bakka kana guutuu haqi',
  Role: 'Gahee',
  'Role *': 'Gahee *',
  'Role name (Amharic)': 'Maqaa gahee (Amaariffa)',
  'Role name (English) *': 'Maqaa gahee (Ingiliffa) *',
  roles: 'gaheewwan',
  'Roles & access': 'Gahee fi hayyama',
  'Roles you can reshape': 'Gaheewwan jijjiiruu dandeessu',
  rules: 'seerota',
  'Rules granted': 'Seerota kenname',
  Save: "Olkaa'i",
  'Save changes': "Jijjiirama olkaa'i",
  'Save rules': "Seerota olkaa'i",
  Saved: "Olkaa'ame",
  'Saving…': "Olkaa'aa jira…",
  Scope: 'Daangaa',
  'Scope each action to all clusters, a cluster or one office.':
    'Gocha tokkoon tokkoon kilastaroota hunda, kilastara tokko ykn waajjira tokkotti daangessi.',
  'Search actions, offices…': 'Gochaawwan, waajjirootni barbaadi…',
  'Search people, offices, records…': 'Namoota, waajjirootni, galmee barbaadi…',
  'Search plans…': 'Karoora barbaadi…',
  'seed accounts': 'herrega seed',
  'Select a role…': 'Gahee filadhu…',
  'Send back': 'Deebisi',
  'Send it back with a reason': 'Sababa waliin deebisi',
  Settings: "Qindaa'ina",
  shown: 'agarsiifame',
  'Sign in': 'Seeni',
  'Sign-in failed. Check the credentials and that the API is running.':
    'Seenuun hin milkoofne. Herrega ilaaliitii API akka hojjetu mirkaneessi.',
  'Sign out': "Ba'i",
  'Signed in as': 'Akka seenaniitti',
  'Signing in…': 'Seenaa jira…',
  'Starting permissions': 'Hayyama jalqabaa',
  State: 'Haala',
  submission: 'galcha',
  submissions: 'galchawwan',
  'Submitted by': 'Kan galche',
  'Submitted weekly updates appear here the moment an office sends them.':
    "Gooroo torbanii galchaman yeroo waajjirri ergu battalumatti asitti mul'atu.",
  'Sum (running cumulative total)': "Ida'ama (walumaagalatti ida'amaa)",
  'Super administrator': "Bulchaa ol'aanaa",
  superuser: "fayyadamaa ol'aanaa",
  'Superuser · every capability': "Fayyadamaa ol'aanaa · dandeettii hunda",
  'Symbol / Abbreviation': 'Mallattoo / Gabaajee',
  'Symbol · ha': 'Mallattoo · ha',
  Target: 'Galma',
  'That change was rejected.': 'Jijjiiramni sun hin fudhatamne.',
  'The closing date cannot be before the opening date.':
    "Guyyaan cufinsaa guyyaa baninsaa dura ta'uu hin danda'u.",
  'The office can no longer edit the row. The decision, reviewer and time go to the audit log.':
    "Waajjirri tarree kana ammas gulaaluu hin danda'u. Murtiin, gamaggamaan fi yeroon galmee sakatta'aatti deemu.",
  'The week could not be saved.': "Torban sun olkaa'amuu hin dandeenye.",
  'This account is locked after too many wrong passwords.':
    'Herregaan kun jecha darbii dogoggoraa hedduu booda cufameera.',
  Timeline: 'Sirna yeroo',
  Today: "Har'a",
  'Toggle all': 'Hunda jijjiiri',
  'Token authenticated · Django + PostgreSQL': "Tokeniin mirkanaa'e · Django + PostgreSQL",
  'Try again in': "Irra deebi'ii yaali",
  Unit: 'Safartuu',
  unknown: 'hin beekamu',
  Unlock: 'Bani',
  'Unlock account': 'Herrega bani',
  unlocked: 'baname',
  'unsaved cells': "saanduqoota hin olkaa'amne",
  updated: 'haaromfame',
  'Unsaved changes on this role.': "Gahee kana irratti jijjiiramni hin olkaa'amne jira.",
  'Use the account your administrator assigned to you.':
    'Herrega bulchaan kee siif kenne fayyadami.',
  Username: 'Maqaa fayyadamaa',
  'Username *': 'Maqaa fayyadamaa *',
  'Viewing scope': 'Daangaa ilaaluu',
  'Waiting for you': 'Si eegaa jira',
  Waiting: 'Eegaa jira',
  watch: 'ilaali',
  week: 'torban',
  Week: 'Torban',
  'Weekly execution': 'Raawwii torbanii',
  'Weekly input': 'Galcha torbanii',
  'weekly entries recorded': 'galmeewwan torbanii galmeeffaman',
  weeks: 'torbanoota',
  'Weeks follow the months: 1–7, 8–14, 15–21, 22–30.':
    "Torbanootni ji'oota hordofu: 1–7, 8–14, 15–21, 22–30.",
  'What changed': 'Maal jijjirame',
  'What each event means': 'Taateen tokkoon maal ibsu',
  'What is an approval?': 'Mirkaneessaan maali',
  Window: 'Yeroo',
  W: 'T',
  'WoW %': 'WoW %',
  'Writes in this window': 'Barreeffamni yeroo kana keessatti',
  'Wrong password.': 'Jecha darbii dogoggoraa.',
  'wrong password in this window': 'jechi darbii dogoggoraa yeroo kana keessatti',

  /* Audit detail: verbs, the noun of each record type, and the panel titles. */
  changes: 'jijjiirama',
  created: 'uume',
  deleted: 'haqe',
  'signed in': 'seene',
  'signed out': 'bahe',
  'failed to sign in': 'seenuu hin dandeenye',
  'was locked out': 'cufame',
  submitted: 'galche',
  approved: 'mirkaneesse',
  returned: 'deebise',
  corrected: 'sirreesse',
  'changed the permissions of': 'hayyama isaa jijjiire',
  'changed the access of': 'argannoo isaa jijjiire',
  'opened for reporting': 'gabaasaaf bane',
  'changed the dates of': 'guyyaa isaa jijjiire',
  reopened: 'irra deebi\'ee bane',
  'a user account': 'herrega fayyadamaa',
  'a role': 'gahee tokko',
  'a language': 'afaan tokko',
  'a translation': 'hiikkaa tokko',
  'a metric': 'safartuu tokko',
  'a sub-city': 'kutaa magaalaa',
  'a cluster': 'kilastara tokko',
  'an office': 'waajjira tokko',
  'an outcome': 'kaayyoo tokko',
  'an action': 'gocha tokko',
  'a reporting week': 'torban gabaasaa',
  'the status thresholds': 'daangaa haalaa',
  'a quarter': 'kurmaana tokko',
  'a fiscal year': 'waggaa baajataa',
  'the calendar rules': 'seera kaleendarii',
  Yes: 'Eeyyee',
  No: 'Lakki',
  Name: 'Maqaa',
  'Outcomes inside': 'Kaayyoo keessatti argaman',
  'Jobs inside': 'Hojiiwwan keessatti argaman',
  'Weeks inside': 'Torbanoota keessatti argaman',
  'Reported so far': 'Hanga ammaatti gabaafame',
  'Password replaced': 'Jechi darbii jijjiirame',
  'Reported value': 'Gatii gabaafame',
  'Attempts left': 'Yaalii hafe',
  'Account locked': 'Herregni cufameera',
  'Unlocks in (minutes)': "Daqiiqaa keessatti bana",
  'IP address': 'Teessoo IP',
  Browser: 'Ashaarii',
  Language: 'Afaan',
  Table: 'Gabatee',
  Colour: 'Halluu',
  Symbol: 'Mallattoo',
  Aggregation: 'Walitti qabaa',
  'Fiscal year': 'Waggaa baajataa',
  Quarter: 'Kurmaana',
  Starts: 'Jalqaba',
  Ends: 'Xumura',
  Activated: 'Sochii qabaate',
  'Year starts in month': "Waggaan ji'a itti jalqabu",
  'Year starts on day': 'Waggaan guyyaa itti jalqabu',
  'Quarters per year': "Kurmaana waggaa tokkoon",
  'Deadline hour': "Sa'aatii dhumaa",
  'On-track floor (%)': 'Daangaa gadi "karaa irra" (%)',
  'At-risk floor (%)': 'Daangaa gadi "balaa irra" (%)',
  'On track colour': 'Halluu "karaa irra"',
  'At risk colour': 'Halluu "balaa irra"',
  'Lagging colour': 'Halluu "duubatti hafe"',
  'Native name': "Maqaa afaanichaatiin",
  Default: 'Durtii',
  Order: 'Tartiiba',
  Text: 'Barruu',
  Value: 'Gatii',
  Note: 'Yaadannoo',
  'Rows in this save': "Tarreeffama olkaa'ina kana keessaa",
  'Created with': 'Wanti uumame',
  'Now reads': 'Amma akkana jedha',
  'As it was deleted': 'Akkaataa haqame',
  'Permissions that moved': 'Hayyamni jijjiirame',
  'Actions submitted': 'Gochaawwan galchaman',
  'Saved, but no stored value changed.': "Olkaa'ame, garuu gatii olkaa'ame hin jijjiiramne.",
}

/**
 * Dictionaries for every language that is not written inline at the call site.
 * English is the key, so an unfinished language still reads correctly.
 */
export const STATIC_TEXT: Record<string, Record<string, string>> = { om: OM_TEXT }

/**
 * Translate `english` (with optional inline Amharic) into `locale`.
 *
 * Resolution order: the interface table loaded from the backend
 * (`Translation.entity="ui"`, editable in the Languages tab) first, then the
 * inline Amharic at the call site, then the static dictionary, then English.
 * Because every screen already goes through `lab()`, a translation saved in
 * the workspace applies to every page and table without a deploy.
 */
export function translate(locale: Locale, english: string, amharic?: string): string {
  const stored = interfaceCopy(locale, english)
  if (stored) return stored
  if (locale === 'am') return amharic || STATIC_TEXT.am?.[english] || english
  if (locale === 'en') return english
  return STATIC_TEXT[locale]?.[english] || english
}

/**
 * The `lab('English', 'አማርኛ')` helper every screen already uses, extended with
 * the dictionary languages. Swap the local arrow function for this call.
 */
export function makeLab(locale: Locale) {
  return (english: string, amharic?: string) => translate(locale, english, amharic)
}

/**
 * The marker a week is written with: `W7` in English, `ሳ7` in Amharic (ሳምንት)
 * and `T7` in Afaan Oromoo (torban).
 *
 * The letter is a dictionary entry of its own, so a workspace can change it in
 * the Languages tab and every table header, pill and banner follows. Weeks are
 * never printed as a bare number in one language and a Latin `W` in another.
 */
export function weekMark(locale: Locale, sequence: number): string {
  return `${translate(locale, 'W', 'ሳ')}${sequence}`
}

/** A span of weeks: `W1–W4`, `ሳ1–ሳ4`, `T1–T4`. */
export function weekSpan(locale: Locale, first: number, last: number): string {
  return `${weekMark(locale, first)}–${weekMark(locale, last)}`
}

/** A BCP-47 tag Intl understands, with a safe fallback. */
export function localeTag(locale: Locale): string {
  if (locale === 'am') return 'am-ET'
  if (locale === 'om') return 'om-ET'
  if (locale === 'en') return 'en-GB'
  return `${locale}-ET`
}

export function isAmharic(locale: Locale): boolean {
  return locale === 'am'
}

/** Language rows for the switcher, falling back to the static registry. */
export function availableLanguages(remote?: LanguageInfo[] | null): LanguageInfo[] {
  const list = remote?.filter((language) => language.is_active !== false) ?? []
  return list.length ? list : LANGUAGES
}

/** Pick a stored language code, falling back to the default language. */
export function normalizeLocale(value: unknown, remote?: LanguageInfo[] | null): string {
  if (typeof value !== 'string') return 'am'
  const trimmed = value.trim()
  if (!trimmed) return 'am'
  const languages = availableLanguages(remote)
  if (languages.some((language) => language.code === trimmed)) return trimmed
  if (/^[a-z]{2,5}(-[a-z0-9]{2,4})?$/i.test(trimmed)) return trimmed
  return languages.find((language) => language.is_default)?.code ?? 'am'
}

/**
 * Localized label for just the cycle:
 * English: '2nd 90-day cycle'
 * Amharic: '2ኛው የ90 ቀን ዑደት'
 * Afaan Oromoo: 'Marsaa guyyaa 90 2ffaa'
 * Tigrinya: '2ይ ዙር 90 መዓልቲ'
 */
export function formatCycleLabel(
  quarter?: { sequence?: number; label?: string; cycle_label?: string } | null,
  locale: Locale = 'am',
): string {
  const seqMatch = quarter?.cycle_label?.match(/^(\d+)/) || quarter?.label?.match(/(\d+)/)
  const seq = quarter?.sequence ?? (seqMatch ? parseInt(seqMatch[1], 10) : 2)

  if (locale === 'am') {
    return `${seq}ኛው የ90 ቀን ዑደት`
  }
  if (locale === 'om') {
    return `Marsaa guyyaa 90 ${seq}ffaa`
  }
  if (locale === 'ti') {
    return `${seq}ይ ዙር 90 መዓልቲ`
  }
  return quarter?.cycle_label ?? `${ordinalEnglish(seq)} 90-day cycle`
}

/**
 * Dynamic localized subtitle for the cycle:
 * English: '2nd 90-day cycle · Quarter 2 of Fiscal year 2019'
 * Amharic: '2ኛው የ90 ቀን ዑደት · የ2019 በጀት ዓመት 2ኛ ሩብ ዓመት'
 * Afaan Oromoo: 'Marsaa guyyaa 90 2ffaa · Waggaa baajataa 2019 Kurmaana 2ffaa'
 * Tigrinya: '2ይ ዙር 90 መዓልቲ · በጀት ዓመት 2019 2ይ ርብዒ ዓመት'
 */
export function formatCycleSubtitle(
  quarter?: { sequence?: number; label?: string; cycle_label?: string; fiscal_year?: string } | null,
  fiscalYear?: { year?: number; label?: string } | null,
  locale: Locale = 'am',
): string {
  const seqMatch = quarter?.cycle_label?.match(/^(\d+)/) || quarter?.label?.match(/(\d+)/)
  const seq = quarter?.sequence ?? (seqMatch ? parseInt(seqMatch[1], 10) : 2)
  const yearMatch = typeof quarter?.fiscal_year === 'string' ? quarter.fiscal_year.match(/(\d{4})/) : null
  const year = fiscalYear?.year ?? (yearMatch ? parseInt(yearMatch[1], 10) : 2019)

  if (locale === 'am') {
    return `${seq}ኛው የ90 ቀን ዑደት · የ${year} በጀት ዓመት ${seq}ኛ ሩብ ዓመት`
  }
  if (locale === 'om') {
    return `Marsaa guyyaa 90 ${seq}ffaa · Waggaa baajataa ${year} Kurmaana ${seq}ffaa`
  }
  if (locale === 'ti') {
    return `${seq}ይ ዙር 90 መዓልቲ · በጀት ዓመት ${year} ${seq}ይ ርብዒ ዓመት`
  }
  const cycle = quarter?.cycle_label ?? `${ordinalEnglish(seq)} 90-day cycle`
  const qLabel = quarter?.label ?? `Quarter ${seq}`
  const fyLabel = fiscalYear?.label ?? `Fiscal year ${year}`
  return `${cycle} · ${qLabel} of ${fyLabel}`
}

function ordinalEnglish(n: number): string {
  if (n === 1) return '1st'
  if (n === 2) return '2nd'
  if (n === 3) return '3rd'
  return `${n}th`
}

/**
 * Localized summary for quarter and elapsed week:
 * e.g. Amharic: '2ኛ ሩብ ዓመት · ሳምንት 2 ከ 12'
 * English: 'Quarter 2 · week 2 of 12'
 */
export function formatQuarterWeekSummary(
  quarter?: { sequence?: number; label?: string; cycle_label?: string } | null,
  week?: number,
  totalWeeks?: number,
  locale: Locale = 'am',
): string {
  const seqMatch = quarter?.cycle_label?.match(/^(\d+)/) || quarter?.label?.match(/(\d+)/)
  const seq = quarter?.sequence ?? (seqMatch ? parseInt(seqMatch[1], 10) : 2)
  const w = week ?? 1
  const total = totalWeeks ?? 12

  if (locale === 'am') {
    return `${seq}ኛ ሩብ ዓመት · ሳምንት ${w} ከ ${total}`
  }
  if (locale === 'om') {
    return `Kurmaana ${seq}ffaa · torban ${w} keessaa ${total}`
  }
  if (locale === 'ti') {
    return `${seq}ይ ርብዒ ዓመት · ሰሙን ${w} ካብ ${total}`
  }
  return `Quarter ${seq} · week ${w} of ${total}`
}

/** Localized quarter name, e.g. '2ኛ ሩብ ዓመት' or 'Quarter 2'. */
export function formatQuarterLabel(
  quarter?: { sequence?: number; label?: string; cycle_label?: string } | null,
  locale: Locale = 'am',
): string {
  const seqMatch = quarter?.cycle_label?.match(/^(\d+)/) || quarter?.label?.match(/(\d+)/)
  const seq = quarter?.sequence ?? (seqMatch ? parseInt(seqMatch[1], 10) : 2)

  if (locale === 'am') return `${seq}ኛ ሩብ ዓመት`
  if (locale === 'om') return `Kurmaana ${seq}ffaa`
  if (locale === 'ti') return `${seq}ይ ርብዒ ዓመት`
  return quarter?.label ?? `Quarter ${seq}`
}

/** Localized fiscal year label: 'የ2019 በጀት ዓመት' vs 'Fiscal Year 2019'. */
export function formatFiscalYear(fiscalYear?: string | number | null, locale: Locale = 'am'): string {
  if (!fiscalYear) return locale === 'am' ? 'የበጀት ዓመት' : 'Fiscal Year'
  const match = String(fiscalYear).match(/(\d{4})/)
  const year = match ? match[1] : String(fiscalYear)
  if (locale === 'am') return `የ${year} በጀት ዓመት`
  if (locale === 'om') return `Waggaa baajataa ${year}`
  if (locale === 'ti') return `በጀት ዓመት ${year}`
  return `Fiscal Year ${year}`
}

/**
 * Real-time aligned greeting:
 * Morning (05:00 - 11:59): እንደምን አደሩ / Good morning
 * Afternoon (12:00 - 17:59): እንደምን ዋሉ / Good afternoon
 * Evening (18:00 - 04:59): እንደምን አመሹ / Good evening
 */
export function formatTimeGreeting(
  name?: string,
  locale: Locale = 'am',
  date: Date = new Date(),
): string {
  const hour = date.getHours()
  const isMorning = hour >= 5 && hour < 12
  const isAfternoon = hour >= 12 && hour < 18

  const cleanName = name && name !== 'there' ? name : ''

  if (locale === 'am') {
    const greeting = isMorning ? 'እንደምን አደሩ' : isAfternoon ? 'እንደምን ዋሉ' : 'እንደምን አመሹ'
    return cleanName ? `${greeting}፣ ${cleanName}` : greeting
  }
  if (locale === 'om') {
    const greeting = isMorning ? 'Akkam bultan' : isAfternoon ? 'Akkam ooltan' : 'Akkam galgalaan'
    return cleanName ? `${greeting}, ${cleanName}` : greeting
  }
  if (locale === 'ti') {
    const greeting = isMorning ? 'ከመይ ሓዲርኩም' : isAfternoon ? 'ከመይ ውዒልኩም' : 'ከመይ ኣምሲኹም'
    return cleanName ? `${greeting}፣ ${cleanName}` : greeting
  }
  const greeting = isMorning ? 'Good morning' : isAfternoon ? 'Good afternoon' : 'Good evening'
  return cleanName ? `${greeting}, ${cleanName}` : greeting
}

/** Localize standard metric units (count -> ቁጥር, status -> ደረጃ, ETB -> ብር, etc.) */
export function formatMetricUnit(unit?: string | null, locale: Locale = 'am'): string {
  if (!unit) return ''
  const trimmed = unit.trim()
  const lower = trimmed.toLowerCase()

  if (locale === 'am') {
    if (lower === 'count' || lower === 'number') return 'ቁጥር'
    if (lower === 'status' || lower === 'milestone') return 'ደረጃ / ሁኔታ'
    if (lower === 'etb' || lower === 'currency' || lower === 'birr') return 'ብር'
    if (lower === 'percent' || lower === '%') return '%'
    if (lower === 'ratio' || lower === 'rate') return 'ምጥጥን'
    if (lower === 'km' || lower === 'kilometer' || lower === 'kilometre') return 'ኪ.ሜ'
    if (lower === 'm' || lower === 'meter' || lower === 'metre') return 'ሜትር'
    if (lower === 'person' || lower === 'people') return 'ሰው'
    if (lower === 'household' || lower === 'households') return 'ቤተሰብ'
    if (lower === 'school' || lower === 'schools') return 'ት/ቤት'
    if (lower === 'hospital' || lower === 'hospitals') return 'ሆስፒታል'
    if (lower === 'hectare' || lower === 'hectares') return 'ሄክታር'
    if (lower === 'quintal' || lower === 'quintals') return 'ኩንታል'
    if (lower === 'liter' || lower === 'litres' || lower === 'litre' || lower === 'liters') return 'ሊትር'
    if (lower === 'ton' || lower === 'tons' || lower === 'tonne') return 'ቶን'
    if (lower === 'day' || lower === 'days') return 'ቀን'
    if (lower === 'hour' || lower === 'hours') return 'ሰዓት'
  }
  if (locale === 'om') {
    if (lower === 'count' || lower === 'number') return 'lakkoofsa'
    if (lower === 'status' || lower === 'milestone') return 'sadarkaa'
    if (lower === 'etb' || lower === 'currency' || lower === 'birr') return 'Qarshii'
    if (lower === 'percent' || lower === '%') return '%'
    if (lower === 'ratio' || lower === 'rate') return 'reesshiyoo'
    if (lower === 'km') return 'km'
  }
  if (locale === 'ti') {
    if (lower === 'count' || lower === 'number') return 'ቁጽሪ'
    if (lower === 'status' || lower === 'milestone') return 'ደረጃ'
    if (lower === 'etb' || lower === 'currency' || lower === 'birr') return 'ቅርሺ'
    if (lower === 'percent' || lower === '%') return '%'
    if (lower === 'ratio' || lower === 'rate') return 'ምጥጥን'
    if (lower === 'km') return 'ኪ.ሜ'
  }
  return trimmed
}

/* ---- Tenant data translations ------------------------------------------- */

/** `language → field → text`, the shape the API returns for one record. */
export type TranslationFields = Record<string, Record<string, string>>
/** `group → language → field → text` (goal / action / office / cluster). */
export type TranslationGroups = Record<string, TranslationFields>

/**
 * Pick a stored translation for `field`, falling back to the inline Amharic
 * column the models carry and finally to the English original.
 */
export function localizedText(
  fields: TranslationFields | undefined | null,
  field: string,
  locale: Locale,
  fallback: string,
  amharic?: string,
): string {
  const translated = fields?.[locale]?.[field]
  if (translated && translated.trim()) return translated
  if (locale === 'am' && amharic && amharic.trim()) return amharic
  return fallback
}

/** Same lookup for a nested bundle such as an action row's `translations`. */
export function localizedGroup(
  groups: TranslationGroups | undefined | null,
  group: string,
  field: string,
  locale: Locale,
  fallback: string,
  amharic?: string,
): string {
  return localizedText(groups?.[group], field, locale, fallback, amharic)
}
