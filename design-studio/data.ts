/**
 * DEV-ONLY design research data for the Ledgerline Design Preview Studio.
 * Nothing in /design-studio is imported by the app or included in `npm run build`.
 * "Observed" values were read from each live site's computed styles on 18/12/2026.
 */

export interface Ref {
  name: string
  url: string
  image?: string
  category: string
  style: string
  observed: string
  works: string
  a11y: string
  learn: string
  avoid: string
  swatches: string[]
  type: string
}

export const RESEARCH: Ref[] = [
  {
    name: 'YNAB', url: 'https://www.ynab.com/', image: 'https://www.ynabassets.com/assets/img_default_opengraph.png', category: 'Budgeting',
    style: 'Friendly, illustrated, method-led',
    observed: 'Display "Wishfarm Semibold" 64px; body Figtree. Hero subhead set in Wishfarm Medium Italic 24px. Cream page #FEF9ED, "blurple" hero #545BFE, navy #1C1F58, lime CTA #AEE865, green #01744E.',
    works: 'Opens with a feeling, not a feature ("Do you worry about money?"). Teaches a method rather than listing features.',
    a11y: 'Large type. Cream text on saturated blurple hero; italic subhead is harder for some readers.',
    learn: 'Lead with the reassurance Ledgerline gives. Explain the method (record once, project forward) in plain steps.',
    avoid: 'Blurple + lime, flying-money illustration, long italic text.',
    swatches: ['#FEF9ED', '#545BFE', '#1C1F58', '#AEE865', '#01744E'], type: 'Wishfarm / Figtree',
  },
  {
    name: 'Monarch', url: 'https://www.monarch.com/', category: 'Money management',
    style: 'Warm editorial, premium',
    observed: 'Headings "ABC Otto" serif 48px at weight 350; body "ABC Oracle" 18px / 25.2px. Page #FDF8ED, ink #22201D, orange #F35B16. Granular cookie toggles shown on load.',
    works: 'A light serif on warm cream makes money feel calm and grown-up. Body at 18px is comfortable.',
    a11y: 'Comfortable body size and warm, low-glare background. Video hero sits behind UI; cookie panel covers content on load.',
    learn: 'Warm paper + quiet serif works for finance. Ledgerline already lives near here, so it must differentiate.',
    avoid: 'Cream + orange + light serif together would read as a Monarch copy.',
    swatches: ['#FDF8ED', '#22201D', '#F35B16', '#F3ECD7'], type: 'ABC Otto / ABC Oracle',
  },
  {
    name: 'Copilot Money', url: 'https://copilot.money/', image: 'https://www.copilot.money/og/default.jpg', category: 'Budgeting',
    style: 'Polished Apple-style SaaS',
    observed: 'Matter throughout; h1 64px/600; subhead 24px/30px. Pale blue page #F1F7FE, navy #143352, CTA blue #437CEF. Secondary text is navy at 70% opacity.',
    works: 'Very large, calm type and lots of space. Trust chips (ratings, platforms) right under the promise.',
    a11y: 'Large text helps. Opacity-based grey text needs checking per background.',
    learn: 'Generous type scale for the one number that matters. Small, factual trust chips.',
    avoid: 'Blue gradient SaaS look: the generic look Ledgerline should move away from.',
    swatches: ['#F1F7FE', '#143352', '#437CEF', '#F9FAFB'], type: 'Matter',
  },
  {
    name: 'Lunch Money', url: 'https://lunchmoney.app/', image: 'https://lunchmoney.app/assets/images/og/og-image-new.png', category: 'Budgeting',
    style: 'Indie, tidy, teal',
    observed: 'Avenir / Helvetica; h1 60px/600 in #444. Teal CTA #2C6A64, dark teal #22302E, mint sections #EEF4F2, cream #FBF7EE. Faint dot pattern behind the hero.',
    works: 'Three numbered getting-started steps, an honest comparison table, FAQ in expandable sections.',
    a11y: 'Numbered steps and collapsible FAQ reduce load. Pattern behind headline adds noise.',
    learn: 'Numbered steps for onboarding and the first-customer playbook. Comparison tables for opportunities.',
    avoid: 'Patterned background behind text.',
    swatches: ['#FAFAFA', '#2C6A64', '#22302E', '#EEF4F2', '#FBF7EE'], type: 'Avenir',
  },
  {
    name: 'Actual Budget', url: 'https://actualbudget.org/', image: 'https://actualbudget.org/img/og.webp', category: 'Open-source, privacy-first',
    style: 'Developer docs, dark',
    observed: 'Inter Variable; h1 48px/800; body 17px / 28px. Dark #242526, navy #2E346B, purple CTA #967BD3. Centred multi-line intro paragraph.',
    works: '"You own your data" is said plainly and early. Light and dark screenshots of every feature.',
    a11y: 'Good line height. Long centred paragraphs are harder to track line to line.',
    learn: 'Ledgerline shares this privacy promise; say it as confidently, as a feature not small print.',
    avoid: 'Purple accent, centred body text, docs-site template feel.',
    swatches: ['#242526', '#2E346B', '#967BD3', '#E3E3E3'], type: 'Inter',
  },
  {
    name: 'PocketSmith', url: 'https://pocketsmith.com/', image: 'https://www.pocketsmith.com/open-graph/main.png', category: 'Cash-flow forecasting',
    style: 'Playful serif, plum',
    observed: 'ProximaVara body; large serif display headline in plum #650D85 on a pink wash; donut chart with an ALL-CAPS "SPENDING" label. Purples #7F4694, #421B50.',
    works: 'Its calendar forecast is the closest analogue to Ledgerline\'s month projection. Big serif headline has personality.',
    a11y: 'Strong headline contrast. Pink gradient wash and caps labels add noise.',
    learn: 'Show the projection as the hero idea: "what happens to my money this month".',
    avoid: 'Purple/pink palette, gradients.',
    swatches: ['#650D85', '#7F4694', '#421B50', '#FBE7E6'], type: 'ProximaVara + display serif',
  },
  {
    name: 'Vault22 (formerly 22seven)', url: 'https://vault22.com/', image: 'https://vault22.com/images/og/og-home.jpg', category: 'South African money app',
    style: 'Calm, photographic, local',
    observed: '22seven.com redirects here. Headings Onest 42.6px/600; body Inter. Navy #042B47, green CTA #01C38D, off-white #F7F6F3. Hero body 14.2px white over a photo; ALL-CAPS buttons and eyebrow.',
    works: 'South African context and non-prescriptive tone ("The decisions remain yours").',
    a11y: 'Small white text over a photo and all-caps buttons are readability risks.',
    learn: 'Local, respectful, non-judgemental voice. Ledgerline is SA-first: say so in the identity.',
    avoid: 'Text over photography, caps buttons, small hero text.',
    swatches: ['#042B47', '#01C38D', '#F7F6F3'], type: 'Onest / Inter',
  },
  {
    name: 'Wise', url: 'https://wise.com/za/', image: 'https://wise.com/public-resources/assets/icons/wise-personal/share_landscape.png', category: 'Money transfer',
    style: 'Bold display, product-first',
    observed: 'Display "Wise Sans" 86px/800; body Inter 16px / 24px, +0.16px tracking; secondary text #454745. Forest #163300 with bright green #9FE870 buttons.',
    works: 'A live calculator in the hero shows the product before any marketing. Huge display, modest body.',
    a11y: 'Dark forest text on bright green buttons gives high contrast. Body slightly tracked.',
    learn: 'Show real numbers immediately. One confident display face for headline numbers.',
    avoid: 'Their bright green and Wise Sans look are strongly theirs.',
    swatches: ['#163300', '#9FE870', '#0E0F0C', '#454745'], type: 'Wise Sans / Inter',
  },
  {
    name: 'Monzo', url: 'https://monzo.com/', image: 'https://images.ctfassets.net/ro61k101ee59/2TTYm6n3SCsWCaZnIT3Vo1/dd3379fae4c09ed2c86a4e7effafaace/Open_Graph_monzo.com__50_.jpg', category: 'Bank',
    style: 'Friendly, conversational',
    observed: 'MonzoSansDisplay 48.8px/800 headings; MonzoSansText body 20px / 28px. Navy #112231 / #091723, coral #FF4F40, mint #F2F8F3.',
    works: 'Plain, friendly language. Body text at 20px is easy to read.',
    a11y: 'Large body text and clear hierarchy. Legal small print under most cards.',
    learn: 'Warm conversational microcopy. Larger body text than the current 14px.',
    avoid: 'Coral is Monzo\'s signature.',
    swatches: ['#112231', '#FF4F40', '#F2F8F3', '#091723'], type: 'Monzo Sans',
  },
  {
    name: 'Upwork', url: 'https://www.upwork.com/', image: 'https://acquisition-ui-assets.static-upwork.com/brontes/canopy-v31/open-graph/up-open-graph.jpg', category: 'Freelance marketplace (side income)',
    style: 'Marketplace, green',
    observed: 'Neue Montreal; h1 48px/550; body 16px / 24px with +0.64px tracking. Green #108A00, near-black #1A1A1A, grey #F9FAFB.',
    works: 'Skill-led browsing, categories and filters are a familiar model for "Discover opportunities".',
    a11y: 'Clear body size; heavy tracking. Dense marketplace listings.',
    learn: 'Skill tags and simple filters. Keep the opportunity list scannable.',
    avoid: 'Marketplace density and "hustle" tone.',
    swatches: ['#108A00', '#1A1A1A', '#F9FAFB', '#E0E6EB'], type: 'Neue Montreal',
  },
]

/** Non-competitor references for the inspiration board. */
export const EXTRA_REFS: Pick<Ref, 'name' | 'url' | 'image' | 'category' | 'works' | 'learn' | 'avoid' | 'a11y'>[] = [
  { name: 'GOV.UK Design System', url: 'https://design-system.service.gov.uk/', image: 'https://design-system.service.gov.uk/assets/images/govuk-opengraph-image.png', category: 'Accessibility / plain language',
    works: 'Observed: 19px body / 25px line height. Plain language, one thing per page, very visible yellow focus.', learn: 'Bigger body text, obvious focus, question-style forms.', avoid: 'Government look.', a11y: 'A benchmark for readable, accessible public services.' },
  { name: 'Financial Times', url: 'https://www.ft.com/', category: 'Editorial finance',
    works: 'Observed: "Metric" sans for headlines over the FT\'s salmon paper. Paper colour is the brand.', learn: 'A paper colour can be an identity on its own. Editorial hierarchy for numbers.', avoid: 'FT salmon pink.', a11y: 'Not measured.' },
  { name: 'Atkinson Hyperlegible (Braille Institute)', url: 'https://brailleinstitute.org/freefont', category: 'Typography',
    works: 'Unambiguous letterforms: I l 1 and 0 O are distinct. Free for commercial use.', learn: 'For a money app, figure and letter distinction matters on every screen.', avoid: 'Treating it as a "dyslexia font": its claims are about low vision; no study cited.', a11y: 'Designed for legibility; benefit for dyslexia is individual.' },
  { name: 'W3C COGA "Making content usable"', url: 'https://www.w3.org/TR/coga-usable/', category: 'Cognitive accessibility',
    works: 'Patterns: clear purpose, familiar hierarchy, consistent design, clear steps, words instead of percentages, avoid data loss.', learn: 'Pair percentages with words ("about 6 in every R10"). Keep earlier steps visible.', avoid: 'n/a', a11y: 'Supplemental W3C guidance; not required for WCAG conformance.' },
]

export const TERRITORIES = [
  { name: 'The honest ledger', refs: ['Monarch', 'PocketSmith', 'Actual Budget', 'Financial Times'],
    mood: 'Accounting paper, ruled lines, tabular figures, editorial print. Calm, exact, trustworthy.',
    readability: 'Ruled lines group rows without heavy boxes. Risk: serif body text and fine rules; keep body sans and rules subtle.' },
  { name: 'South African everyday', refs: ['Vault22 (formerly 22seven)', 'Monzo', 'Wise'],
    mood: 'Light and colour of SA landscape and craft: fynbos, highveld sun, shweshwe indigo. Warm and local.',
    readability: 'Warm colours can tire eyes when saturated; keep them as accents, never as text backgrounds.' },
  { name: 'Workbench for growth', refs: ['Upwork', 'Lunch Money', 'YNAB'],
    mood: 'Plans, steps, tools and checklists for building a second income. Practical and encouraging.',
    readability: 'Step lists and checklists lower cognitive load. Risk: density in opportunity lists.' },
  { name: 'Calm clarity', refs: ['GOV.UK Design System', 'Copilot Money', 'Atkinson Hyperlegible (Braille Institute)'],
    mood: 'Large body text, few colours, obvious focus and actions. Nothing competes with the numbers.',
    readability: 'The most direct path to dyslexia-friendly defaults. Risk: can feel clinical without a voice.' },
]

export interface Palette {
  bg: string; surface: string; surface2: string; ink: string; muted: string; border: string
  accent: string; accentInk: string; accentSoft: string; link: string
  positive: string; negative: string; warning: string; c1: string; c2: string; c3: string
}

export interface Concept {
  id: string
  name: string
  tagline: string
  philosophy: string
  inspiration: string
  fonts: { display: string; body: string; num?: string; displayWeight: number; displayStyle?: string; displayStretch?: string }
  light: Palette
  dark: Palette
  ui: { radius: number; card: 'ruled' | 'bordered' | 'filled' | 'shadow' | 'ink'; nav: 'sidebar' | 'top' | 'rail'; pattern?: 'rules' | 'grid' | 'band' | 'none'; caps?: boolean }
  surfaces: string
  components: string
  navigation: string
  icons: string
  motion: string
  distinctive: string
  concerns: string
  dyslexia: string
  cognitive: string
  a11y: string
  scores: { readability: number; identity: number; calm: number; fit: number }
}

export const CONCEPTS: Concept[] = [
  {
    id: 'ruled-ledger', name: 'Ruled Ledger', tagline: 'The honest page your money is written on',
    philosophy: 'Ledgerline is a ledger: rows, dates, amounts, a line drawn under the total. Turn that literal idea into the identity. Warm paper, ruled rows instead of boxes, an editorial serif for headings and big numbers, and a highly legible sans for everything you read.',
    inspiration: 'Financial Times (paper as identity), Monarch (calm serif on warm paper, but greener and without orange), PocketSmith (projection as the hero), GOV.UK (larger body text), Atkinson Hyperlegible (distinct figures).',
    fonts: { display: 'Newsreader', body: 'Atkinson Hyperlegible Next', displayWeight: 500 },
    light: { bg: '#F3F0E8', surface: '#FBFAF6', surface2: '#EAE5D9', ink: '#1B1F1C', muted: '#525B55', border: '#D3CBB9', accent: '#1F5C45', accentInk: '#F7F5EF', accentSoft: '#DCE9E1', link: '#1F5C45', positive: '#1E6A46', negative: '#9B3328', warning: '#7E560D', c1: '#2B7A55', c2: '#9A6A1C', c3: '#51648C' },
    dark: { bg: '#111614', surface: '#19201C', surface2: '#222A25', ink: '#ECE8DE', muted: '#A6AFA8', border: '#36423B', accent: '#7CC8A0', accentInk: '#0D1511', accentSoft: '#1D3A2D', link: '#8ED4AE', positive: '#7CC8A0', negative: '#EE8A7C', warning: '#E3B867', c1: '#4FB083', c2: '#D7A24E', c3: '#8EA2D6' },
    ui: { radius: 6, card: 'ruled', nav: 'sidebar', pattern: 'none' },
    surfaces: 'Warm paper page, slightly lighter "sheet" surfaces. No shadows. A double rule under totals, like an accounts book.',
    components: 'Cards become sheets with a heading and ruled rows. Buttons: solid bottle green, 6px radius, 44px tall. Inputs with a clear 1.5px border.',
    navigation: 'Keeps the familiar left sidebar with text labels; current page marked with a green bar and bold text, not colour alone.',
    icons: 'Lucide line icons kept (already in the app), always beside a text label. Brand mark: a ledger line under a rising row of figures.',
    motion: 'Almost none: 150ms colour changes; the commitment bar draws once. Nothing loops.',
    distinctive: 'No finance competitor uses the ruled-ledger metaphor. It is literally the product name, and it keeps the current green so the PWA icon and brand recognition carry over.',
    concerns: 'Serif headings must stay big (18px+) to stay legible. Ruled rows need enough contrast to be seen but not so much they feel like a spreadsheet.',
    dyslexia: 'Body in Atkinson Hyperlegible Next at 16px / 1.6, left-aligned, max ~70 characters. Distinct 0/O, 1/l/I for amounts. Serif only for large headings and the hero number. No caps labels, no italics.',
    cognitive: 'One hero number per screen, ruled rows read top to bottom, explanations folded under "Why this appears". Familiar layout reduces relearning for current users.',
    a11y: 'All text pairs pass AA in both themes (see Accessibility tab). Focus is a 3px green outline with offset. Positive/negative always also shown with a sign and word.',
    scores: { readability: 5, identity: 5, calm: 5, fit: 5 },
  },
  {
    id: 'fynbos', name: 'Fynbos', tagline: 'Rooted in the Cape, growing slowly and surely',
    philosophy: 'A South African botanical identity. Fynbos is resilient, slow-growing and diverse, like building a second income from small steps. Earthy rust, sage and clay over warm stone.',
    inspiration: 'Vault22 (SA context, calm tone), Monzo (warm, friendly voice), YNAB (emotional reassurance).',
    fonts: { display: 'Fraunces', body: 'Figtree', displayWeight: 600 },
    light: { bg: '#F6F0EA', surface: '#FFFCF9', surface2: '#EDE3DA', ink: '#2A1D18', muted: '#65524A', border: '#DCCBBE', accent: '#A13D27', accentInk: '#FFF8F4', accentSoft: '#F6DED5', link: '#A13D27', positive: '#3F6B3A', negative: '#9E2A3C', warning: '#835709', c1: '#4F7A48', c2: '#C4683E', c3: '#8C7A3A' },
    dark: { bg: '#1A1411', surface: '#241C18', surface2: '#2E2520', ink: '#F2E8E0', muted: '#BBA99D', border: '#45382F', accent: '#F08B6E', accentInk: '#2A120A', accentSoft: '#4A271D', link: '#F5A089', positive: '#A6C99B', negative: '#F28B98', warning: '#E7B865', c1: '#8DBB80', c2: '#F08B6E', c3: '#D2BE72' },
    ui: { radius: 14, card: 'filled', nav: 'sidebar', pattern: 'none' },
    surfaces: 'Warm stone page, cream cards with soft 14px corners. Small botanical line illustrations only in empty states.',
    components: 'Pill-ish buttons in protea rust. Cards filled, no borders. Milestones as growing sprigs.',
    navigation: 'Sidebar with soft pill highlight.',
    icons: 'Rounded line icons; botanical spot illustrations for empty states and milestones.',
    motion: 'Gentle growth animation on milestone reach; otherwise still.',
    distinctive: 'Unmistakably South African without clichés. Nobody in the category uses an earthy botanical palette.',
    concerns: 'Rust accent sits close to "negative" red: needs icons and words for losses. Fraunces has quirky soft shapes some readers dislike at small sizes.',
    dyslexia: 'Figtree body is open and simple. Warm low-glare background. Fraunces only at 20px+. Rust/red confusion is a risk for colour-blind users: never colour alone.',
    cognitive: 'Friendly, low-pressure. Illustrations must not crowd data screens.',
    a11y: 'Passes AA; rust vs negative red must be separated by icon + label.',
    scores: { readability: 4, identity: 5, calm: 4, fit: 4 },
  },
  {
    id: 'statement', name: 'Statement', tagline: 'Plain facts, printed clearly',
    philosophy: 'Utilitarian and honest, like a well-designed bank statement or receipt. Monospaced figures, hairline rules, black ink, one signal orange for actions. Nothing decorative.',
    inspiration: 'Actual Budget (no-nonsense, privacy), Wise (product-first numbers), GOV.UK (plainness).',
    fonts: { display: 'IBM Plex Sans', body: 'IBM Plex Sans', num: 'IBM Plex Mono', displayWeight: 600 },
    light: { bg: '#F3F3EF', surface: '#FFFFFF', surface2: '#E7E7E1', ink: '#101010', muted: '#555555', border: '#B9B9B1', accent: '#B83C08', accentInk: '#FFFFFF', accentSoft: '#FBE3D6', link: '#A63607', positive: '#166534', negative: '#9F1239', warning: '#854D0E', c1: '#166534', c2: '#B83C08', c3: '#404040' },
    dark: { bg: '#0C0C0C', surface: '#161616', surface2: '#202020', ink: '#F2F2F2', muted: '#A8A8A8', border: '#4A4A4A', accent: '#FF8A4C', accentInk: '#1A0A00', accentSoft: '#3A1D0F', link: '#FF9B66', positive: '#6CCB8F', negative: '#FF7A94', warning: '#EBC064', c1: '#6CCB8F', c2: '#FF8A4C', c3: '#BDBDBD' },
    ui: { radius: 2, card: 'ink', nav: 'top', pattern: 'none' },
    surfaces: 'Flat white sheets with ink hairline borders; square corners.',
    components: 'Rectangular buttons, monospaced amounts right-aligned, dotted leaders between label and amount.',
    navigation: 'Top tab bar with text; underline for current page.',
    icons: 'Minimal: icons only where they add meaning, always labelled.',
    motion: 'None beyond instant state changes.',
    distinctive: 'Feels like a tool, not an app. Strong, memorable, cheap to maintain.',
    concerns: 'Monospaced numbers are wide; long amounts wrap on mobile. Can feel cold; little encouragement for the income-growth journey.',
    dyslexia: 'Plex Sans body is clear; monospace used only for figures (which aids column alignment). High contrast black on off-white can glare for some: offer the soft surface option.',
    cognitive: 'Very predictable. Top nav with 6 items fits desktop; mobile needs a menu.',
    a11y: 'Highest contrast of all concepts.',
    scores: { readability: 4, identity: 4, calm: 3, fit: 3 },
  },
  {
    id: 'clear-water', name: 'Clear Water', tagline: 'Nothing between you and your numbers',
    philosophy: 'Accessibility-first. One highly legible typeface everywhere, larger body text, soft blue-grey surfaces that reduce glare, one deep teal for action. The design steps back.',
    inspiration: 'GOV.UK Design System (19px body, obvious focus), Copilot Money (large, calm type), Atkinson Hyperlegible, W3C COGA patterns.',
    fonts: { display: 'Atkinson Hyperlegible Next', body: 'Atkinson Hyperlegible Next', displayWeight: 700 },
    light: { bg: '#EDF2F3', surface: '#FFFFFF', surface2: '#E1E9EB', ink: '#13262B', muted: '#43585E', border: '#BFCED2', accent: '#0E636D', accentInk: '#FFFFFF', accentSoft: '#D5ECEE', link: '#0E636D', positive: '#1D6B43', negative: '#A3302A', warning: '#7D5700', c1: '#1D8A6A', c2: '#C07A1E', c3: '#5A6F9C' },
    dark: { bg: '#0E181B', surface: '#152227', surface2: '#1D2D32', ink: '#E2EDEF', muted: '#A2B6BB', border: '#33474D', accent: '#63C6D1', accentInk: '#04191C', accentSoft: '#163A40', link: '#7DD3DD', positive: '#73CFA0', negative: '#F08F86', warning: '#E6BE60', c1: '#57C29A', c2: '#E0A24E', c3: '#9AB0E0' },
    ui: { radius: 10, card: 'bordered', nav: 'sidebar', pattern: 'none' },
    surfaces: 'White cards on soft blue-grey page, clear 1px borders, generous padding.',
    components: '48px buttons, big form fields, labels above inputs, error messages with icons.',
    navigation: 'Sidebar with large targets; current page has a filled background and a left bar.',
    icons: 'Lucide line icons at 20px, always labelled.',
    motion: 'Minimal; fully respects reduced motion.',
    distinctive: 'Distinctive in its restraint and generosity, less so as a brand. Teal is shared with Lunch Money.',
    concerns: 'Least memorable identity. Blue-grey can feel clinical; teal is common in fintech.',
    dyslexia: 'Strongest default readability: 17px body / 1.65, single typeface, short lines, no caps, no italics, clear spacing.',
    cognitive: 'Lowest cognitive load. Larger everything means more scrolling on mobile.',
    a11y: 'Passes AA comfortably; designed around WCAG 1.4.12 spacing overrides.',
    scores: { readability: 5, identity: 2, calm: 5, fit: 4 },
  },
  {
    id: 'highveld', name: 'Highveld Sun', tagline: 'Bright mornings for your money',
    philosophy: 'Optimistic and expressive. Highveld sunshine yellow as the action colour, dark charcoal ink, a characterful grotesque for headings. Built to make the side-income journey feel exciting.',
    inspiration: 'YNAB (energy, emotion), Monzo (friendly copy), Wise (big confident display).',
    fonts: { display: 'Bricolage Grotesque', body: 'Nunito Sans', displayWeight: 700 },
    light: { bg: '#FFF7E6', surface: '#FFFFFF', surface2: '#F6EBD3', ink: '#241F17', muted: '#5E5444', border: '#E3D3B2', accent: '#F2B705', accentInk: '#241F17', accentSoft: '#FCEBB4', link: '#7A5200', positive: '#2D6A2F', negative: '#A8321F', warning: '#8A4B00', c1: '#3D8B40', c2: '#E5A100', c3: '#C0532E' },
    dark: { bg: '#1B1812', surface: '#25211A', surface2: '#302A20', ink: '#F5EEDF', muted: '#BCAF98', border: '#4A4133', accent: '#F2B705', accentInk: '#1B1812', accentSoft: '#4A3A0C', link: '#F6C83E', positive: '#8FD18F', negative: '#F29180', warning: '#F0A860', c1: '#79C27C', c2: '#F2B705', c3: '#E98A66' },
    ui: { radius: 16, card: 'shadow', nav: 'top', pattern: 'none' },
    surfaces: 'Warm cream page, white cards with soft shadow, big rounded corners.',
    components: 'Chunky yellow buttons with dark text, celebratory milestone states.',
    navigation: 'Top navigation; bottom tab bar on mobile.',
    icons: 'Duotone icons with yellow fill.',
    motion: 'Playful spring on milestone completion; confetti-free.',
    distinctive: 'Very ownable colour in SA finance; joyful.',
    concerns: 'Yellow cannot be used as text on light backgrounds (fails contrast): needs a separate dark gold for links. Bright yellow areas can glare for some readers.',
    dyslexia: 'Nunito Sans body is rounded and open. Large yellow fills may cause visual stress for some; keep to buttons.',
    cognitive: 'Encouraging; risk of feeling "gamified" for a serious money tool.',
    a11y: 'Passes when yellow is only a fill with dark text.',
    scores: { readability: 4, identity: 5, calm: 2, fit: 3 },
  },
  {
    id: 'brass-ink', name: 'Brass & Ink', tagline: 'Private banking, for everyone',
    philosophy: 'Premium and sophisticated: deep ink navy with brass details, a tall elegant serif for headings. Communicates privacy and seriousness.',
    inspiration: 'Monarch (premium serif), Financial Times (editorial), Actual Budget (privacy confidence).',
    fonts: { display: 'Instrument Serif', body: 'Inter', displayWeight: 400 },
    light: { bg: '#F6F3EC', surface: '#FFFFFF', surface2: '#ECE7DC', ink: '#161A2B', muted: '#535969', border: '#D6CEBD', accent: '#1E2A4A', accentInk: '#F6F1E4', accentSoft: '#E4E7EF', link: '#1E2A4A', positive: '#2A6B4A', negative: '#9D2F2F', warning: '#7E5E12', c1: '#2A6B4A', c2: '#B08A3A', c3: '#1E2A4A' },
    dark: { bg: '#0C1020', surface: '#141A2D', surface2: '#1C2339', ink: '#EDE7D7', muted: '#A9AEC0', border: '#323B5A', accent: '#D4AF62', accentInk: '#14110A', accentSoft: '#3A3220', link: '#DDBD78', positive: '#7FCBA0', negative: '#EF8E8E', warning: '#E3BE6E', c1: '#7FCBA0', c2: '#D4AF62', c3: '#8FA2D8' },
    ui: { radius: 4, card: 'bordered', nav: 'sidebar', pattern: 'none' },
    surfaces: 'Ivory and ink; thin brass rules; dark theme is the hero.',
    components: 'Navy buttons with ivory text; brass for highlights only.',
    navigation: 'Sidebar; serif page titles.',
    icons: 'Fine line icons.',
    motion: 'Slow, subtle fades.',
    distinctive: 'Looks expensive. Strong dark mode.',
    concerns: 'Instrument Serif is condensed and only one weight: poor for anything under 24px. "Private banking" can feel exclusive for people on one income.',
    dyslexia: 'Inter body is fine; condensed display serif is a risk for headings. Keep headings large.',
    cognitive: 'Calm but formal; tone might intimidate.',
    a11y: 'Passes AA; brass must not be used for small text in light mode.',
    scores: { readability: 3, identity: 4, calm: 4, fit: 2 },
  },
  {
    id: 'workshop', name: 'Workshop', tagline: 'Plans, tools and a place to build',
    philosophy: 'A maker\'s workbench: kraft paper, blueprint blue, safety orange. Emphasises the plan-and-build side of earning a second income.',
    inspiration: 'Upwork (skills, opportunities), Lunch Money (numbered steps), YNAB (method).',
    fonts: { display: 'Space Grotesk', body: 'Public Sans', displayWeight: 700 },
    light: { bg: '#EEE6D8', surface: '#FAF6EE', surface2: '#E3D9C7', ink: '#1D2227', muted: '#525A63', border: '#C7BAA3', accent: '#1D5AA0', accentInk: '#FFFFFF', accentSoft: '#DCE7F4', link: '#1D5AA0', positive: '#2F6B34', negative: '#A1301E', warning: '#8A4A06', c1: '#2F7A3A', c2: '#B4520A', c3: '#1D5AA0' },
    dark: { bg: '#13171B', surface: '#1B2126', surface2: '#242C33', ink: '#E9E4DA', muted: '#A7AEB6', border: '#3A4550', accent: '#82B4F0', accentInk: '#0B1A2B', accentSoft: '#1D324B', link: '#94C0F4', positive: '#86C98C', negative: '#F08C7A', warning: '#F0AE6A', c1: '#74BE7E', c2: '#F0AE6A', c3: '#82B4F0' },
    ui: { radius: 4, card: 'bordered', nav: 'rail', pattern: 'grid' },
    surfaces: 'Kraft page with a faint blueprint grid in margins only; off-white cards.',
    components: 'Checklist-style tasks, step numbers in squares, stamp-like badges.',
    navigation: 'Icon + label rail.',
    icons: 'Tool-like icons; numbered steps.',
    motion: 'Checklist ticks animate.',
    distinctive: 'Great for the opportunities half of the app.',
    concerns: 'Over-indexes on side income; the cash-flow half feels secondary. Grid texture can distract.',
    dyslexia: 'Public Sans body is clear. Grid pattern must stay out of text areas.',
    cognitive: 'Step-based structure helps; textures add noise.',
    a11y: 'Passes AA.',
    scores: { readability: 4, identity: 4, calm: 3, fit: 3 },
  },
  {
    id: 'shweshwe', name: 'Shweshwe', tagline: 'Indigo cloth, careful patterns',
    philosophy: 'Inspired by shweshwe, the indigo-dyed printed cotton worn across South Africa: deep indigo, fine geometric repeats, ochre accents. The pattern appears only as a narrow decorative band, never behind text.',
    inspiration: 'Vault22 (local identity), Monzo (bold brand colour), Wise (confident blocks).',
    fonts: { display: 'Outfit', body: 'Hanken Grotesk', displayWeight: 600 },
    light: { bg: '#F2F3F8', surface: '#FFFFFF', surface2: '#E4E7F1', ink: '#141A33', muted: '#4C5472', border: '#C6CCE0', accent: '#22336E', accentInk: '#FFFFFF', accentSoft: '#DDE3F5', link: '#22336E', positive: '#1F6A48', negative: '#A52A2A', warning: '#8A5500', c1: '#2F8A64', c2: '#C2721E', c3: '#22336E' },
    dark: { bg: '#0D1226', surface: '#151C37', surface2: '#1E2645', ink: '#E8EBF6', muted: '#A8AFCB', border: '#323D69', accent: '#9DB2F5', accentInk: '#0D1226', accentSoft: '#25336A', link: '#AFC0F7', positive: '#79CFA3', negative: '#F2928E', warning: '#E9BE6A', c1: '#79CFA3', c2: '#E9A35A', c3: '#9DB2F5' },
    ui: { radius: 8, card: 'bordered', nav: 'top', pattern: 'band' },
    surfaces: 'Cool white page; a narrow shweshwe-style geometric band at the top of the app and on milestone cards.',
    components: 'Indigo buttons, ochre highlights for milestones.',
    navigation: 'Top navigation with the pattern band above.',
    icons: 'Geometric line icons.',
    motion: 'None.',
    distinctive: 'Proudly local and recognisable.',
    concerns: 'Indigo can read as generic "tech blue/indigo" without the pattern. Cultural motif must be used respectfully and ideally with a South African designer\'s input.',
    dyslexia: 'Hanken Grotesk body is clean. Pattern kept away from text.',
    cognitive: 'Clear; band is the only decoration.',
    a11y: 'Passes AA.',
    scores: { readability: 4, identity: 4, calm: 4, fit: 3 },
  },
  {
    id: 'notebook', name: 'Field Notebook', tagline: 'Your plans, in your own handwriting (but legible)',
    philosophy: 'Retro-inspired: a pocket field notebook with graph paper, slab-serif headings and leather-brown accents. Personal, private, analogue, like money notes you keep yourself.',
    inspiration: 'Lunch Money (indie warmth), PocketSmith (personality), Actual Budget ("you own your data").',
    fonts: { display: 'Zilla Slab', body: 'Lexend', displayWeight: 600 },
    light: { bg: '#F6F5EF', surface: '#FFFFFD', surface2: '#ECEADF', ink: '#22262E', muted: '#555B67', border: '#CFCBBB', accent: '#6E4626', accentInk: '#FFFFFF', accentSoft: '#EFE2D4', link: '#6E4626', positive: '#2C6A3B', negative: '#A2302C', warning: '#7A5A0A', c1: '#3A7D4C', c2: '#A9672F', c3: '#4F6A8F' },
    dark: { bg: '#18191D', surface: '#212328', surface2: '#2A2D33', ink: '#ECEAE2', muted: '#A9ADB6', border: '#40444D', accent: '#DDA77D', accentInk: '#1E1206', accentSoft: '#43301F', link: '#E6B892', positive: '#86C996', negative: '#F0928B', warning: '#E3BF6B', c1: '#86C996', c2: '#DDA77D', c3: '#93AEDB' },
    ui: { radius: 3, card: 'bordered', nav: 'sidebar', pattern: 'grid' },
    surfaces: 'Graph-paper page (very faint), cards like notebook pages with a margin line.',
    components: 'Slab headings, tick-box tasks, stamp badges.',
    navigation: 'Sidebar like notebook tabs.',
    icons: 'Hand-drawn-feel icons (would need custom set).',
    motion: 'None.',
    distinctive: 'Charming and personal.',
    concerns: 'Graph paper behind content is visual noise for many readers; custom icons add cost. Retro can feel twee.',
    dyslexia: 'Lexend body was designed for reading fluency (its own claims, evidence mixed). Background grid is the main risk; must turn off under "comfortable background".',
    cognitive: 'Friendly; texture competes with data.',
    a11y: 'Passes AA; texture needs to be decorative-only and very faint.',
    scores: { readability: 3, identity: 4, calm: 3, fit: 3 },
  },
  {
    id: 'poster', name: 'Poster', tagline: 'Big numbers. No small print.',
    philosophy: 'Bold and experimental: oversized wide headings, flat blocks of vermilion and black, numbers as graphics. The most opinionated direction.',
    inspiration: 'Wise (huge display type), Monzo (bold brand), editorial poster design.',
    fonts: { display: 'Archivo', body: 'Archivo', displayWeight: 800, displayStretch: '125%' },
    light: { bg: '#F1EEE8', surface: '#FFFFFF', surface2: '#E4E0D7', ink: '#0B0B0B', muted: '#4E4E4E', border: '#B5B0A4', accent: '#C7381A', accentInk: '#FFFFFF', accentSoft: '#F8DCD3', link: '#A82E14', positive: '#1D6B3A', negative: '#8E1B3E', warning: '#7C5500', c1: '#1D6B3A', c2: '#C7381A', c3: '#0B0B0B' },
    dark: { bg: '#0B0B0B', surface: '#161616', surface2: '#222222', ink: '#F4F1EA', muted: '#ABABAB', border: '#444444', accent: '#FF7552', accentInk: '#1A0600', accentSoft: '#45190E', link: '#FF8C6E', positive: '#79D39A', negative: '#FF86A8', warning: '#F2C25E', c1: '#79D39A', c2: '#FF7552', c3: '#D8D8D8' },
    ui: { radius: 0, card: 'ink', nav: 'top', pattern: 'none', caps: true },
    surfaces: 'Flat, square blocks; heavy 2px ink borders.',
    components: 'Huge hero numbers; uppercase wide headings; block buttons.',
    navigation: 'Top bar.',
    icons: 'Few; arrows as graphic elements.',
    motion: 'Numbers count up once.',
    distinctive: 'Unforgettable.',
    concerns: 'Uppercase wide headings are harder to read; vermilion action colour is easily confused with "negative". Loud for a calm money tool.',
    dyslexia: 'Weakest: caps and extended widths reduce word-shape recognition. Body Archivo is fine.',
    cognitive: 'High visual intensity; numbers clear.',
    a11y: 'Passes AA contrast but caps and red-as-action are real usability concerns.',
    scores: { readability: 2, identity: 5, calm: 1, fit: 2 },
  },
]

export const FONT_URL =
  'https://fonts.googleapis.com/css2?' +
  [
    'family=Newsreader:opsz,wght@6..72,400..700',
    'family=Atkinson+Hyperlegible+Next:wght@400;500;700',
    'family=Fraunces:opsz,wght@9..144,400..700',
    'family=Figtree:wght@400;500;700',
    'family=IBM+Plex+Sans:wght@400;500;600',
    'family=IBM+Plex+Mono:wght@400;500',
    'family=Bricolage+Grotesque:wght@400..800',
    'family=Nunito+Sans:wght@400;600;700',
    'family=Instrument+Serif',
    'family=Inter:wght@400;500;600',
    'family=Space+Grotesk:wght@500;700',
    'family=Public+Sans:wght@400;600;700',
    'family=Outfit:wght@500;600;700',
    'family=Hanken+Grotesk:wght@400;600;700',
    'family=Zilla+Slab:wght@500;600;700',
    'family=Lexend:wght@400;500;600',
    'family=Archivo:wdth,wght@62..125,400..800',
  ].join('&') + '&display=swap'

/** Current production tokens, for "before" comparison. */
export const CURRENT: Concept = {
  ...CONCEPTS[0]!,
  id: 'current', name: 'Current design', tagline: 'Geist, cards everywhere, 13–14px text',
  fonts: { display: 'Geist Variable', body: 'Geist Variable', displayWeight: 600 },
  light: { bg: '#f1efea', surface: '#faf9f6', surface2: '#e9e6df', ink: '#1a1f1c', muted: '#5f655f', border: '#dcd8cf', accent: '#1f5c45', accentInk: '#f6f5f0', accentSoft: '#dbe8e0', link: '#1f5c45', positive: '#2e7d54', negative: '#a63d32', warning: '#9a6b12', c1: '#278057', c2: '#b0802f', c3: '#6b6fc0' },
  dark: { bg: '#141917', surface: '#1b211e', surface2: '#232b27', ink: '#e8e6df', muted: '#9aa39c', border: '#2c3530', accent: '#6fbf95', accentInk: '#0f1512', accentSoft: '#1f3a2e', link: '#6fbf95', positive: '#6fbf95', negative: '#e27b6e', warning: '#d9ad55', c1: '#36a070', c2: '#bf8d3f', c3: '#7f86d8' },
  ui: { radius: 8, card: 'bordered', nav: 'sidebar', pattern: 'none' },
}
