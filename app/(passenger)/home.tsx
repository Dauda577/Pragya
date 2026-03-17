import { useState, useRef, useEffect } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, TextInput, ScrollView,
  ActivityIndicator, Dimensions, Animated, Platform
} from 'react-native'
import MapView, { Marker } from 'react-native-maps'
import * as Location from 'expo-location'
import { useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'
import { createTrip, subscribeToTrip } from '../../lib/realtime'
import { KUMASI_CENTER, DEFAULT_DELTA, searchPlace, Coordinate } from '../../lib/maps'

const { height: SCREEN_HEIGHT } = Dimensions.get('window')
const SHEET_MIN = 140
const SHEET_MAX = SCREEN_HEIGHT * 0.55

type RideOption = {
  id: string
  label: string
  emoji: string
  seats: number
  eta: string
  price: string
}

const RIDE_OPTIONS: RideOption[] = [
  { id: 'standard', label: 'Standard Pragya', emoji: '🛺', seats: 3, eta: '2 min', price: 'GH₵ 5' },
  { id: 'shared',   label: 'Shared Pragya',   emoji: '🛺', seats: 2, eta: '4 min', price: 'GH₵ 3' },
  { id: 'express',  label: 'Express Pragya',  emoji: '🚀', seats: 3, eta: '1 min', price: 'GH₵ 8' },
]

const PAYMENT_METHODS = [
  { id: 'momo', label: 'MTN MoMo', emoji: '📱' },
  { id: 'cash', label: 'Cash',     emoji: '💵' },
  { id: 'card', label: 'Card',     emoji: '💳' },
]

const QUICK_DESTINATIONS = [
  { label: 'Kejetia Market',  emoji: '🏪' },
  { label: 'KNUST',           emoji: '🎓' },
  { label: 'Manhyia Palace',  emoji: '👑' },
  { label: 'Suame Magazine',  emoji: '🔧' },
]

export default function PassengerHome() {
  const router = useRouter()
  const mapRef = useRef<MapView>(null)
  const sheetAnim = useRef(new Animated.Value(SHEET_MIN)).current

  const [step, setStep] = useState<'idle' | 'destination' | 'options' | 'payment' | 'searching'>('idle')
  const [destination, setDestination] = useState('')
  const [destinationCoord, setDestinationCoord] = useState<Coordinate | null>(null)
  const [searchResults, setSearchResults] = useState<{ label: string; coordinate: Coordinate }[]>([])
  const [searching, setSearching] = useState(false)
  const [selectedRide, setSelectedRide] = useState<string>('standard')
  const [selectedPayment, setSelectedPayment] = useState<string>('momo')
  const [userLocation, setUserLocation] = useState<Coordinate | null>(null)
  const [userName, setUserName] = useState('there')

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.phone) setUserName(user.phone.slice(-4))
    })

    // Get user GPS location
    Location.requestForegroundPermissionsAsync().then(({ status }) => {
      if (status === 'granted') {
        Location.getCurrentPositionAsync({}).then((loc) => {
          const coord = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          }
          setUserLocation(coord)
          mapRef.current?.animateToRegion({ ...coord, ...DEFAULT_DELTA }, 1000)
        })
      }
    })
  }, [])

  // Search destinations as user types
  useEffect(() => {
    if (destination.length < 3) { setSearchResults([]); return }
    const timer = setTimeout(async () => {
      setSearching(true)
      const results = await searchPlace(destination)
      setSearchResults(results)
      setSearching(false)
    }, 600)
    return () => clearTimeout(timer)
  }, [destination])

  const expandSheet = (toStep: typeof step) => {
    setStep(toStep)
    Animated.spring(sheetAnim, {
      toValue: SHEET_MAX, useNativeDriver: false, friction: 8,
    }).start()
  }

  const collapseSheet = () => {
    setStep('idle')
    setDestination('')
    setSearchResults([])
    Animated.spring(sheetAnim, {
      toValue: SHEET_MIN, useNativeDriver: false, friction: 8,
    }).start()
  }

  const handleSelectDestination = (label: string, coord: Coordinate) => {
    setDestination(label.split(',')[0])
    setDestinationCoord(coord)
    setSearchResults([])

    // Fit map to show both user and destination
    if (userLocation && mapRef.current) {
      mapRef.current.fitToCoordinates([userLocation, coord], {
        edgePadding: { top: 80, right: 80, bottom: 80, left: 80 },
        animated: true,
      })
    }
    expandSheet('options')
  }

  const handleBookRide = async () => {
    setStep('searching')
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const selectedRideOpt = RIDE_OPTIONS.find(r => r.id === selectedRide)!
    const fare = parseInt(selectedRideOpt.price.replace(/\D/g, ''))

    const { data: trip, error } = await createTrip({
      passengerId: user.id,
      pickup: userLocation
        ? `${userLocation.latitude.toFixed(5)},${userLocation.longitude.toFixed(5)}`
        : 'Kumasi',
      destination,
      fare,
      rideType: selectedRide,
      paymentMethod: selectedPayment,
    })

    if (error || !trip) { setStep('payment'); return }

    const tripChannel = subscribeToTrip(trip.id, (updatedTrip) => {
      if (updatedTrip.status === 'accepted') {
        supabase.removeChannel(tripChannel)
        router.push({
          pathname: '/(passenger)/tracking',
          params: { tripId: updatedTrip.id, driverId: updatedTrip.driver_id },
        })
      }
    })
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }

  return (
    <SafeAreaView style={styles.safe}>

      {/* Real map */}
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{ ...KUMASI_CENTER, ...DEFAULT_DELTA }}
          showsUserLocation
          showsMyLocationButton={false}
        >
          {userLocation && (
            <Marker coordinate={userLocation} title="You">
              <View style={styles.userMarker}>
                <Text style={{ fontSize: 22 }}>📍</Text>
              </View>
            </Marker>
          )}
          {destinationCoord && (
            <Marker coordinate={destinationCoord} title={destination}>
              <View style={styles.destMarker}>
                <Text style={{ fontSize: 22 }}>📌</Text>
              </View>
            </Marker>
          )}
        </MapView>

        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.greeting}>
            <Text style={styles.greetingText}>Hi ···{userName} 👋</Text>
          </View>
          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom sheet */}
      <Animated.View style={[styles.sheet, { height: sheetAnim }]}>
        <View style={styles.sheetHandle} />

        {step === 'idle' && (
          <TouchableOpacity
            style={styles.searchBar}
            onPress={() => expandSheet('destination')}
            activeOpacity={0.8}
          >
            <Text style={styles.searchIcon}>🔍</Text>
            <Text style={styles.searchPlaceholder}>Where are you going?</Text>
          </TouchableOpacity>
        )}

        {step === 'destination' && (
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.inputRow}>
              <TextInput
                style={styles.destInput}
                placeholder="Search destination in Kumasi"
                placeholderTextColor="#64748B"
                value={destination}
                onChangeText={setDestination}
                autoFocus
              />
              <TouchableOpacity onPress={collapseSheet}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            {/* Search results */}
            {searching && (
              <ActivityIndicator color="#F97316" style={{ marginBottom: 12 }} />
            )}
            {searchResults.length > 0 && (
              <View style={styles.searchResults}>
                {searchResults.map((r, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.searchResultItem}
                    onPress={() => handleSelectDestination(r.label, r.coordinate)}
                  >
                    <Text style={styles.searchResultEmoji}>📍</Text>
                    <Text style={styles.searchResultText} numberOfLines={2}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Quick destinations */}
            {searchResults.length === 0 && !searching && (
              <>
                <Text style={styles.sectionLabel}>Quick destinations</Text>
                {QUICK_DESTINATIONS.map((d) => (
                  <TouchableOpacity
                    key={d.label}
                    style={styles.quickDest}
                    onPress={() => {
                      setDestination(d.label)
                      searchPlace(d.label).then((results) => {
                        if (results.length > 0) {
                          handleSelectDestination(results[0].label, results[0].coordinate)
                        } else {
                          expandSheet('options')
                        }
                      })
                    }}
                  >
                    <View style={styles.quickDestIcon}>
                      <Text style={styles.quickDestEmoji}>{d.emoji}</Text>
                    </View>
                    <Text style={styles.quickDestLabel}>{d.label}</Text>
                    <Text style={styles.quickDestArrow}>›</Text>
                  </TouchableOpacity>
                ))}
              </>
            )}
          </ScrollView>
        )}

        {step === 'options' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity onPress={() => expandSheet('destination')}>
                <Text style={styles.backText}>← Back</Text>
              </TouchableOpacity>
              <Text style={styles.sheetTitle}>Choose your ride</Text>
            </View>
            <View style={styles.tripSummary}>
              <Text style={styles.tripLabel}>📍 Your location  →  📌 {destination}</Text>
            </View>
            {RIDE_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[styles.rideCard, selectedRide === opt.id && styles.rideCardSelected]}
                onPress={() => setSelectedRide(opt.id)}
              >
                <Text style={styles.rideEmoji}>{opt.emoji}</Text>
                <View style={styles.rideInfo}>
                  <Text style={[styles.rideLabel, selectedRide === opt.id && styles.rideLabelSelected]}>
                    {opt.label}
                  </Text>
                  <Text style={styles.rideMeta}>{opt.seats} seats · ETA {opt.eta}</Text>
                </View>
                <View style={styles.rideRight}>
                  <Text style={styles.ridePrice}>{opt.price}</Text>
                  {selectedRide === opt.id && <Text style={styles.rideCheck}>✓</Text>}
                </View>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.btn} onPress={() => expandSheet('payment')}>
              <Text style={styles.btnText}>Continue</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {step === 'payment' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity onPress={() => expandSheet('options')}>
                <Text style={styles.backText}>← Back</Text>
              </TouchableOpacity>
              <Text style={styles.sheetTitle}>Payment</Text>
            </View>
            <Text style={styles.sectionLabel}>Pay with</Text>
            <View style={styles.paymentRow}>
              {PAYMENT_METHODS.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.paymentCard, selectedPayment === p.id && styles.paymentCardSelected]}
                  onPress={() => setSelectedPayment(p.id)}
                >
                  <Text style={styles.paymentEmoji}>{p.emoji}</Text>
                  <Text style={[styles.paymentLabel, selectedPayment === p.id && styles.paymentLabelSelected]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.fareBreakdown}>
              <Text style={styles.fareTitle}>Fare breakdown</Text>
              <View style={styles.fareRow}>
                <Text style={styles.fareKey}>Ride type</Text>
                <Text style={styles.fareVal}>{RIDE_OPTIONS.find(r => r.id === selectedRide)?.label}</Text>
              </View>
              <View style={styles.fareRow}>
                <Text style={styles.fareKey}>Base fare</Text>
                <Text style={styles.fareVal}>{RIDE_OPTIONS.find(r => r.id === selectedRide)?.price}</Text>
              </View>
              <View style={styles.fareRow}>
                <Text style={styles.fareKey}>Distance charge</Text>
                <Text style={styles.fareVal}>GH₵ 2</Text>
              </View>
              <View style={[styles.fareRow, styles.fareTotal]}>
                <Text style={styles.fareTotalKey}>Total</Text>
                <Text style={styles.fareTotalVal}>GH₵ 7</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.btn} onPress={handleBookRide}>
              <Text style={styles.btnText}>Book Pragya 🛺</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {step === 'searching' && (
          <View style={styles.searchingContainer}>
            <ActivityIndicator size="large" color="#F97316" />
            <Text style={styles.searchingTitle}>Finding your Pragya…</Text>
            <Text style={styles.searchingSubtitle}>Matching you with a nearby driver</Text>
            <TouchableOpacity onPress={collapseSheet} style={styles.cancelRideBtn}>
              <Text style={styles.cancelRideText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  mapContainer: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  userMarker: { alignItems: 'center', justifyContent: 'center' },
  destMarker: { alignItems: 'center', justifyContent: 'center' },
  topBar: {
    position: 'absolute', top: 16, left: 16, right: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  greeting: {
    backgroundColor: '#1E293Bcc',
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
  },
  greetingText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  signOutBtn: {
    backgroundColor: '#1E293Bcc',
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20,
  },
  signOutText: { color: '#F87171', fontSize: 13, fontWeight: '600' },
  sheet: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
  },
  sheetHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: '#334155', alignSelf: 'center', marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  backText: { color: '#94A3B8', fontSize: 14 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0F172A', borderRadius: 14, padding: 16, gap: 12,
  },
  searchIcon: { fontSize: 16 },
  searchPlaceholder: { color: '#64748B', fontSize: 15 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12,
  },
  destInput: {
    flex: 1, backgroundColor: '#0F172A', color: '#fff',
    fontSize: 15, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12,
  },
  cancelText: { color: '#F97316', fontSize: 14, fontWeight: '600' },
  searchResults: {
    backgroundColor: '#0F172A', borderRadius: 14, marginBottom: 16, overflow: 'hidden',
  },
  searchResultItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14, borderBottomWidth: 1, borderBottomColor: '#1E293B',
  },
  searchResultEmoji: { fontSize: 16 },
  searchResultText: { flex: 1, color: '#CBD5E1', fontSize: 13 },
  sectionLabel: {
    color: '#475569', fontSize: 12, fontWeight: '600',
    marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.8,
  },
  quickDest: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 14,
    borderBottomWidth: 1, borderBottomColor: '#0F172A',
  },
  quickDestIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center',
  },
  quickDestEmoji: { fontSize: 18 },
  quickDestLabel: { flex: 1, color: '#CBD5E1', fontSize: 15 },
  quickDestArrow: { color: '#475569', fontSize: 18 },
  tripSummary: {
    backgroundColor: '#0F172A', borderRadius: 10, padding: 12, marginBottom: 16,
  },
  tripLabel: { color: '#94A3B8', fontSize: 13 },
  rideCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0F172A', borderRadius: 14,
    padding: 16, marginBottom: 10, gap: 14,
    borderWidth: 1.5, borderColor: '#0F172A',
  },
  rideCardSelected: { borderColor: '#F97316' },
  rideEmoji: { fontSize: 28 },
  rideInfo: { flex: 1 },
  rideLabel: { fontSize: 15, fontWeight: '600', color: '#94A3B8', marginBottom: 2 },
  rideLabelSelected: { color: '#F97316' },
  rideMeta: { fontSize: 12, color: '#475569' },
  rideRight: { alignItems: 'flex-end', gap: 4 },
  ridePrice: { fontSize: 16, fontWeight: '700', color: '#fff' },
  rideCheck: { color: '#F97316', fontSize: 16, fontWeight: '700' },
  paymentRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  paymentCard: {
    flex: 1, backgroundColor: '#0F172A', borderRadius: 12,
    padding: 14, alignItems: 'center', gap: 6,
    borderWidth: 1.5, borderColor: '#0F172A',
  },
  paymentCardSelected: { borderColor: '#F97316' },
  paymentEmoji: { fontSize: 24 },
  paymentLabel: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  paymentLabelSelected: { color: '#F97316' },
  fareBreakdown: {
    backgroundColor: '#0F172A', borderRadius: 14, padding: 16, marginBottom: 20,
  },
  fareTitle: { color: '#94A3B8', fontSize: 13, fontWeight: '600', marginBottom: 12 },
  fareRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  fareKey: { color: '#475569', fontSize: 13 },
  fareVal: { color: '#CBD5E1', fontSize: 13 },
  fareTotal: {
    borderTopWidth: 1, borderTopColor: '#1E293B', marginTop: 6, paddingTop: 10,
  },
  fareTotalKey: { color: '#fff', fontSize: 15, fontWeight: '700' },
  fareTotalVal: { color: '#F97316', fontSize: 16, fontWeight: '700' },
  searchingContainer: {
    flex: 1, alignItems: 'center',
    justifyContent: 'center', gap: 12, paddingVertical: 32,
  },
  searchingTitle: { fontSize: 20, fontWeight: '700', color: '#fff' },
  searchingSubtitle: { fontSize: 14, color: '#94A3B8' },
  cancelRideBtn: { marginTop: 16 },
  cancelRideText: { color: '#F87171', fontSize: 14, fontWeight: '600' },
  btn: {
    backgroundColor: '#F97316', paddingVertical: 16,
    borderRadius: 14, alignItems: 'center', marginTop: 8, marginBottom: 8,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})