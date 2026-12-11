const DATA_BASE_URL =
  "https://venkatmcajj.github.io/react-country-state-city/data"

export interface CountryOption {
  id: number
  name: string
  iso2?: string
  phone_code?: string
}

export interface StateOption {
  id: number
  name: string
  state_code?: string
}

export interface CityOption {
  id: number
  name: string
}

interface CountryStatesEntry {
  id: number
  states?: StateOption[]
}

interface CountryCitiesEntry {
  id: number
  states?: Array<{
    id: number
    cities?: CityOption[]
  }>
}

let countriesPromise: Promise<CountryOption[]> | null = null
let statesRawPromise: Promise<CountryStatesEntry[]> | null = null
let citiesRawPromise: Promise<CountryCitiesEntry[]> | null = null

async function fetchJsonOnce<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "force-cache" })
  if (!res.ok) {
    throw new Error(`Failed to fetch location data (${res.status})`)
  }
  return (await res.json()) as T
}

export function getCountriesCached(): Promise<CountryOption[]> {
  if (!countriesPromise) {
    countriesPromise = fetchJsonOnce<CountryOption[]>(
      `${DATA_BASE_URL}/countriesminified.json`
    ).catch((err) => {
      countriesPromise = null
      throw err
    })
  }
  return countriesPromise
}

function getStatesDataset(): Promise<CountryStatesEntry[]> {
  if (!statesRawPromise) {
    statesRawPromise = fetchJsonOnce<CountryStatesEntry[]>(
      `${DATA_BASE_URL}/statesminified.json`
    ).catch((err) => {
      statesRawPromise = null
      throw err
    })
  }
  return statesRawPromise
}

function getCitiesDataset(): Promise<CountryCitiesEntry[]> {
  if (!citiesRawPromise) {
    citiesRawPromise = fetchJsonOnce<CountryCitiesEntry[]>(
      `${DATA_BASE_URL}/citiesminified.json`
    ).catch((err) => {
      citiesRawPromise = null
      throw err
    })
  }
  return citiesRawPromise
}

export async function getStatesCached(countryId: number): Promise<StateOption[]> {
  if (!countryId) return []
  const all = await getStatesDataset()
  const entry = all.find((item) => item.id === countryId)
  return entry?.states ?? []
}

export async function getCitiesCached(
  countryId: number,
  stateId: number
): Promise<CityOption[]> {
  if (!countryId || !stateId) return []
  const all = await getCitiesDataset()
  const countryEntry = all.find((item) => item.id === countryId)
  const stateEntry = countryEntry?.states?.find((s) => s.id === stateId)
  return stateEntry?.cities ?? []
}

/**
 * Warms the location datasets in the background so country -> state -> city
 * transitions resolve immediately without repeated network requests.
 */
export function prefetchLocationDatasets(): void {
  void getCountriesCached().catch(() => {})
  void getStatesDataset().catch(() => {})
  void getCitiesDataset().catch(() => {})
}
