"use client"

import { useEffect, useRef, useState } from "react"

interface AddressAutocompleteProps {
  value: string
  onChange: (address: string) => void
  placeholder?: string
  className?: string
}

export default function AddressAutocomplete({
  value,
  onChange,
  placeholder = "Enter your address",
  className = "",
}: AddressAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    // Check if Google Maps API is loaded
    if (typeof window !== "undefined" && (window as any).google?.maps?.places) {
      setIsLoaded(true)
    }
  }, [])

  useEffect(() => {
    if (!isLoaded || !inputRef.current) return

    const autocomplete = new (window as any).google.maps.places.Autocomplete(
      inputRef.current,
      {
        types: ["address"],
        componentRestrictions: { country: "ng" }, // Restrict to Nigeria
      }
    )

    const handlePlaceChanged = () => {
      const place = autocomplete.getPlace()
      console.log(place)
      if (place.formatted_address) {
        onChange(place.formatted_address)
      }
    }

    autocomplete.addListener("place_changed", handlePlaceChanged)

    return () => {
      (window as any).google.maps.event.clearInstanceListeners(autocomplete)
    }
  }, [isLoaded, onChange])

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
    />
  )
}
