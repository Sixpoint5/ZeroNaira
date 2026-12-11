"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { Loader, type Libraries } from "@googlemaps/js-api-loader"

const LIBRARIES: Libraries = ["places"]
const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ""

interface GoogleMapsContextValue {
  isLoaded: boolean
  loadError: Error | null
  loadMaps: () => void
}

const GoogleMapsContext = createContext<GoogleMapsContextValue>({
  isLoaded: false,
  loadError: null,
  loadMaps: () => {},
})

export function useGoogleMaps(options?: { autoLoad?: boolean }) {
  const context = useContext(GoogleMapsContext)
  const { loadMaps } = context
  const autoLoad = options?.autoLoad ?? true

  useEffect(() => {
    if (autoLoad) {
      loadMaps()
    }
  }, [autoLoad, loadMaps])

  return context
}

export default function GoogleMapsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadError, setLoadError] = useState<Error | null>(null)
  const isLoadingRef = useRef(false)
  const loaderRef = useRef<Loader | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return

    const win = window as Window & { gm_authFailure?: () => void }
    const previousAuthFailure = win.gm_authFailure

    win.gm_authFailure = () => {
      console.warn(
        "[GoogleMaps] Authentication failed. Verify NEXT_PUBLIC_GOOGLE_MAPS_API_KEY, billing, HTTP referrer restrictions, and that Maps JavaScript API + Places API are enabled."
      )
      setIsLoaded(false)
      setLoadError(new Error("Google Maps authentication failed"))
      previousAuthFailure?.()
    }

    return () => {
      win.gm_authFailure = previousAuthFailure
    }
  }, [])

  const loadMaps = useCallback(() => {
    if (typeof window === "undefined") return

    if (window.google?.maps?.places) {
      setIsLoaded(true)
      setLoadError(null)
      return
    }

    if (isLoadingRef.current) return

    if (!googleMapsApiKey) {
      const err = new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured")
      console.warn("[GoogleMaps]", err.message)
      setLoadError(err)
      return
    }

    isLoadingRef.current = true

    if (!loaderRef.current) {
      loaderRef.current = new Loader({
        apiKey: googleMapsApiKey,
        version: "weekly",
        libraries: LIBRARIES,
        retries: 0,
      })
    }

    loaderRef.current
      .importLibrary("places")
      .then(() => {
        isLoadingRef.current = false
        setLoadError(null)
        setIsLoaded(true)
      })
      .catch((err: unknown) => {
        isLoadingRef.current = false
        const normalizedError =
          err instanceof Error
            ? err
            : new Error("Failed to load Google Maps Places script")
        console.warn(
          "[GoogleMaps] Could not load Google Maps API script (falling back to manual address entry):",
          normalizedError.message
        )
        setLoadError(normalizedError)
      })
  }, [])

  const contextValue = useMemo(
    () => ({ isLoaded, loadError, loadMaps }),
    [isLoaded, loadError, loadMaps]
  )

  return (
    <GoogleMapsContext.Provider value={contextValue}>
      {children}
    </GoogleMapsContext.Provider>
  )
}
