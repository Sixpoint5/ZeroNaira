"use client"

import { useEffect, useRef } from "react"
import { useGoogleMaps } from "@/contexts/GoogleMaps"

interface AddressAutocompleteProps {
  id?: string
  name?: string
  value: string
  onChange: (address: string) => void
  placeholder?: string
  className?: string
  required?: boolean
}

export default function AddressAutocomplete({
  id = "address",
  name = "address",
  value,
  onChange,
  placeholder = "Enter your address",
  className = "",
  required = false,
}: AddressAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const onChangeRef = useRef(onChange)
  const { isLoaded, loadError } = useGoogleMaps()

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  // If Google Maps auth fails (gm_authFailure), Google's widget disables the input
  // and overwrites its placeholder. Restore normal manual editing immediately.
  useEffect(() => {
    const input = inputRef.current
    if (!loadError || !input) return
    input.disabled = false
    input.classList.remove("gm-err-autocomplete")
    input.style.backgroundImage = ""
    input.placeholder = placeholder
  }, [loadError, placeholder])

  useEffect(() => {
    const input = inputRef.current
    if (
      !isLoaded ||
      loadError ||
      !input ||
      !window.google?.maps?.places?.Autocomplete
    ) {
      return
    }

    const autocomplete = new window.google.maps.places.Autocomplete(input, {
      types: ["address"],
      componentRestrictions: { country: "ng" }, // Restrict to Nigeria
      fields: ["formatted_address", "name"],
    })

    const listener = autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace()
      const selectedAddress = place?.formatted_address || place?.name
      if (selectedAddress) {
        onChangeRef.current(selectedAddress)
      }
    })

    return () => {
      listener.remove()
      window.google?.maps?.event?.clearInstanceListeners(autocomplete)
    }
  }, [isLoaded, loadError])

  return (
    <input
      ref={inputRef}
      type="text"
      id={id}
      name={name}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
      required={required}
    />
  )
}
