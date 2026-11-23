// Same models as the quote form in App.tsx (name, bedrooms, bathrooms). Rent is typed per application.
export interface UnitModel {
  name: string
  bedrooms: number
  bathrooms: number
}

export const UNIT_MODELS: UnitModel[] = [
  { name: 'Keylime', bedrooms: 1, bathrooms: 1 },
  { name: 'Hibiscus', bedrooms: 1, bathrooms: 1 },
  { name: 'Pelican', bedrooms: 1, bathrooms: 1 },
  { name: 'Palm', bedrooms: 1, bathrooms: 1 },
  { name: 'Coral', bedrooms: 1, bathrooms: 1 },
  { name: 'Duvall', bedrooms: 2, bathrooms: 2 },
  { name: 'Seabreeze', bedrooms: 2, bathrooms: 2 },
  { name: 'Mangrove', bedrooms: 2, bathrooms: 2 },
  { name: 'Sunset', bedrooms: 2, bathrooms: 2 },
  { name: 'Sandbar', bedrooms: 3, bathrooms: 2 },
  { name: 'Reef', bedrooms: 3, bathrooms: 2 },
  { name: 'Sunrise', bedrooms: 3, bathrooms: 2 },
  { name: 'Hemingway', bedrooms: 3, bathrooms: 2.5 },
]
