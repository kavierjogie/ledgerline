/**
 * Countries the user can choose. `local` = live local job listings are available for research
 * (the Adzuna API covers these). `areas` = words remote job adverts use for regions this
 * country belongs to, to count adverts open to applicants here.
 */
export interface Country { code: string; name: string; local: boolean; areas: string[] }

const c = (code: string, name: string, local: boolean, ...areas: string[]): Country => ({ code, name, local, areas: [name.toLowerCase(), ...areas] })
const AFRICA = ['africa', 'emea']
const EUROPE = ['europe', 'emea', 'eu']
const AMERICAS = ['americas']

export const COUNTRIES: Country[] = [
  c('ZA', 'South Africa', true, ...AFRICA, 'sa'),
  c('BW', 'Botswana', false, ...AFRICA),
  c('EG', 'Egypt', false, ...AFRICA, 'mena'),
  c('GH', 'Ghana', false, ...AFRICA),
  c('KE', 'Kenya', false, ...AFRICA),
  c('NA', 'Namibia', false, ...AFRICA),
  c('NG', 'Nigeria', false, ...AFRICA),
  c('ZM', 'Zambia', false, ...AFRICA),
  c('ZW', 'Zimbabwe', false, ...AFRICA),
  c('AU', 'Australia', true, 'apac', 'oceania'),
  c('AT', 'Austria', true, ...EUROPE),
  c('BE', 'Belgium', true, ...EUROPE),
  c('BR', 'Brazil', true, ...AMERICAS, 'latam', 'south america'),
  c('CA', 'Canada', true, ...AMERICAS, 'north america'),
  c('FR', 'France', true, ...EUROPE),
  c('DE', 'Germany', true, ...EUROPE),
  c('IN', 'India', true, 'apac', 'asia'),
  c('IT', 'Italy', true, ...EUROPE),
  c('MX', 'Mexico', true, ...AMERICAS, 'latam', 'north america'),
  c('NL', 'Netherlands', true, ...EUROPE),
  c('NZ', 'New Zealand', true, 'apac', 'oceania'),
  c('PL', 'Poland', true, ...EUROPE),
  c('SG', 'Singapore', true, 'apac', 'asia'),
  c('ES', 'Spain', true, ...EUROPE),
  c('CH', 'Switzerland', true, 'europe', 'emea'),
  c('GB', 'United Kingdom', true, ...EUROPE, 'uk'),
  c('US', 'United States', true, ...AMERICAS, 'usa', 'us', 'north america'),
]

export const DEFAULT_COUNTRY = 'ZA'
export const countryOf = (code?: string): Country => COUNTRIES.find((x) => x.code === code) ?? COUNTRIES[0]!

/**
 * Is a remote advert's location requirement open to someone in this country? Matches whole words,
 * so "US" doesn't match "Australia". "Worldwide" and "Anywhere" are open to everyone.
 */
export function openTo(location: string, country: Country) {
  const words = ` ${location.toLowerCase().replace(/[^a-z]+/g, ' ')} `
  return ['worldwide', 'anywhere', 'global', ...country.areas].some((a) => words.includes(` ${a} `))
}
