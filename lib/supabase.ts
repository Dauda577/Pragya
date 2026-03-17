import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import 'react-native-url-polyfill/auto'

const SUPABASE_URL = 'https://tnkcbyxfpdqxbebbuget.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRua2NieXhmcGRxeGJlYmJ1Z2V0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM3MTkxOTksImV4cCI6MjA4OTI5NTE5OX0.lWyHnaVjL-xH4A3f3Xb3xRRl8J1Sz7AL8Vz13U__ihw'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})