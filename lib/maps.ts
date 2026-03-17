export type Coordinate = {
  latitude: number
  longitude: number
}

// Kumasi city center
export const KUMASI_CENTER: Coordinate = {
  latitude: 6.6885,
  longitude: -1.6244,
}

export const DEFAULT_DELTA = {
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
}

// Fetch route using OSRM (free, no API key needed)
export const getDirections = async (
  origin: Coordinate,
  destination: Coordinate
): Promise<Coordinate[]> => {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}?overview=full&geometries=geojson`
    const res = await fetch(url)
    const json = await res.json()
    if (!json.routes || json.routes.length === 0) return []
    return json.routes[0].geometry.coordinates.map(([lng, lat]: number[]) => ({
      latitude: lat,
      longitude: lng,
    }))
  } catch {
    return []
  }
}

// Reverse geocode using Nominatim (free OpenStreetMap geocoder)
export const reverseGeocode = async (coord: Coordinate): Promise<string> => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${coord.latitude}&lon=${coord.longitude}&format=json`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PragyaApp/1.0' },
    })
    const json = await res.json()
    return json.display_name ?? 'Unknown location'
  } catch {
    return 'Unknown location'
  }
}

// Forward geocode — search place names (for destination search)
export const searchPlace = async (query: string): Promise<{ label: string; coordinate: Coordinate }[]> => {
  try {
    const encoded = encodeURIComponent(query + ' Kumasi Ghana')
    const url = `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=5`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PragyaApp/1.0' },
    })
    const json = await res.json()
    return json.map((item: any) => ({
      label: item.display_name,
      coordinate: {
        latitude: parseFloat(item.lat),
        longitude: parseFloat(item.lon),
      },
    }))
  } catch {
    return []
  }
}