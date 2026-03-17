import { supabase } from './supabase'

// ─── TRIPS ───────────────────────────────────────────

export const createTrip = async ({
  passengerId,
  pickup,
  destination,
  fare,
  rideType,
  paymentMethod,
}: {
  passengerId: string
  pickup: string
  destination: string
  fare: number
  rideType: string
  paymentMethod: string
}) => {
  const { data, error } = await supabase
    .from('trips')
    .insert({
      passenger_id: passengerId,
      pickup,
      destination,
      fare,
      ride_type: rideType,
      payment_method: paymentMethod,
      status: 'requesting',
    })
    .select()
    .single()
  return { data, error }
}

export const updateTripStatus = async (
  tripId: string,
  status: string,
  driverId?: string
) => {
  const update: any = { status, updated_at: new Date().toISOString() }
  if (driverId) update.driver_id = driverId
  const { data, error } = await supabase
    .from('trips')
    .update(update)
    .eq('id', tripId)
    .select()
    .single()
  return { data, error }
}

// Listen for trip status changes (passenger side)
export const subscribeToTrip = (
  tripId: string,
  onUpdate: (trip: any) => void
) => {
  const channel = supabase
    .channel(`trip:${tripId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'trips',
        filter: `id=eq.${tripId}`,
      },
      (payload) => onUpdate(payload.new)
    )
    .subscribe()
  return channel
}

// Listen for new trip requests (driver side)
export const subscribeToNewTrips = (
  onNewTrip: (trip: any) => void
) => {
  const channel = supabase
    .channel('new_trips')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'trips',
      },
      (payload) => onNewTrip(payload.new)
    )
    .subscribe()
  return channel
}

// ─── DRIVER LOCATION ─────────────────────────────────

export const upsertDriverLocation = async ({
  driverId,
  latitude,
  longitude,
  heading,
  isOnline,
}: {
  driverId: string
  latitude: number
  longitude: number
  heading?: number
  isOnline: boolean
}) => {
  const { error } = await supabase
    .from('driver_locations')
    .upsert({
      driver_id: driverId,
      latitude,
      longitude,
      heading: heading ?? 0,
      is_online: isOnline,
      updated_at: new Date().toISOString(),
    })
  return { error }
}

// Listen for a specific driver's location (passenger side)
export const subscribeToDriverLocation = (
  driverId: string,
  onUpdate: (location: any) => void
) => {
  const channel = supabase
    .channel(`driver_location:${driverId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'driver_locations',
        filter: `driver_id=eq.${driverId}`,
      },
      (payload) => onUpdate(payload.new)
    )
    .subscribe()
  return channel
}