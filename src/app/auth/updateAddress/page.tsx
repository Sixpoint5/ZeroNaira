"use client"

import Image from "next/image"
import { useState, useEffect, useRef, FormEvent } from "react"
import { updateAddress } from "@/app/actions/user"
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useToast } from "@/contexts/ToastContext"
import AddressAutocomplete from "@/app/components/AddressAutocomplete"
import {
    getCountriesCached,
    getStatesCached,
    getCitiesCached,
    prefetchLocationDatasets,
    type CountryOption,
    type StateOption,
    type CityOption,
} from "@/lib/locations"

export default function UpdateAddress() {
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")
    const { isLoggedIn, user, refreshAuth, isLoading } = useAuth()
    const router = useRouter()
    const toast = useToast()

    // Form data
    const [email, setEmail] = useState("")
    const [countryId, setCountryId] = useState<number>(0)
    const [stateId, setStateId] = useState<number>(0)
    const [cityId, setCityId] = useState<number>(0)
    const [country, setCountry] = useState("")
    const [state, setState] = useState("")
    const [city, setCity] = useState("")
    const [postalcode, setPostalcode] = useState("")
    const [phone, setPhone] = useState("")
    const [address, setAddress] = useState("")

    // Location data & loading flags
    const [countriesList, setCountriesList] = useState<CountryOption[]>([])
    const [statesList, setStatesList] = useState<StateOption[]>([])
    const [citiesList, setCitiesList] = useState<CityOption[]>([])
    const [isLoadingCountries, setIsLoadingCountries] = useState(true)
    const [isLoadingStates, setIsLoadingStates] = useState(false)
    const [isLoadingCities, setIsLoadingCities] = useState(false)

    const hasInitializedRef = useRef(false)
    const stateReqIdRef = useRef(0)
    const cityReqIdRef = useRef(0)

    // Warm location datasets once on mount
    useEffect(() => {
        prefetchLocationDatasets()
    }, [])

    // Load countries and populate user data once auth finishes loading
    useEffect(() => {
        if (isLoading) return

        if (!isLoggedIn) {
            router.push("/auth/login")
            return
        }

        if (hasInitializedRef.current || !user) return
        hasInitializedRef.current = true

        const loadData = async () => {
            setEmail(user.email || "")
            setAddress(user.address || "")
            setPostalcode(user.postalcode || "")
            setPhone(user.phone || "")
            setCountry(user.country || "")
            setState(user.state || "")
            setCity(user.city || "")

            try {
                setIsLoadingCountries(true)
                const countries = await getCountriesCached()
                setCountriesList(countries)

                if (user.country) {
                    const userCountry = countries.find((c) => c.name === user.country)
                    if (userCountry) {
                        setCountryId(userCountry.id)
                        setCountry(userCountry.name)

                        setIsLoadingStates(true)
                        const states = await getStatesCached(userCountry.id)
                        setStatesList(states)
                        setIsLoadingStates(false)

                        if (user.state) {
                            const userState = states.find((s) => s.name === user.state)
                            if (userState) {
                                setStateId(userState.id)
                                setState(userState.name)

                                setIsLoadingCities(true)
                                const cities = await getCitiesCached(userCountry.id, userState.id)
                                setCitiesList(cities)
                                setIsLoadingCities(false)

                                if (user.city) {
                                    const userCity = cities.find((c) => c.name === user.city)
                                    if (userCity) {
                                        setCityId(userCity.id)
                                        setCity(userCity.name)
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (err) {
                console.error("Error loading location data:", err)
                toast.error("Failed to load location options")
            } finally {
                setIsLoadingCountries(false)
                setIsLoadingStates(false)
                setIsLoadingCities(false)
            }
        }

        loadData()
    }, [isLoading, isLoggedIn, user, router, toast])

    const handleCountryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = Number(e.target.value) || 0
        const selectedCountry = countriesList.find((c) => c.id === selectedId)

        setCountryId(selectedId)
        setCountry(selectedCountry?.name || "")

        // Reset state and city
        setStateId(0)
        setState("")
        setCityId(0)
        setCity("")
        setStatesList([])
        setCitiesList([])
        cityReqIdRef.current += 1
        setIsLoadingCities(false)

        if (!selectedId) {
            stateReqIdRef.current += 1
            setIsLoadingStates(false)
            return
        }

        const reqId = ++stateReqIdRef.current
        setIsLoadingStates(true)
        try {
            const states = await getStatesCached(selectedId)
            if (stateReqIdRef.current === reqId) {
                setStatesList(states)
            }
        } catch (err) {
            console.error("Failed to load states:", err)
            toast.error("Failed to load states")
        } finally {
            if (stateReqIdRef.current === reqId) {
                setIsLoadingStates(false)
            }
        }
    }

    const handleStateChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = Number(e.target.value) || 0
        const selectedState = statesList.find((s) => s.id === selectedId)

        setStateId(selectedId)
        setState(selectedState?.name || "")

        // Reset city
        setCityId(0)
        setCity("")
        setCitiesList([])

        if (!selectedId || !countryId) {
            cityReqIdRef.current += 1
            setIsLoadingCities(false)
            return
        }

        const reqId = ++cityReqIdRef.current
        setIsLoadingCities(true)
        try {
            const cities = await getCitiesCached(countryId, selectedId)
            if (cityReqIdRef.current === reqId) {
                setCitiesList(cities)
                if (cities.length === 0 && selectedState?.name) {
                    setCity(selectedState.name)
                }
            }
        } catch (err) {
            console.error("Failed to load cities:", err)
            toast.error("Failed to load cities")
        } finally {
            if (cityReqIdRef.current === reqId) {
                setIsLoadingCities(false)
            }
        }
    }

    const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = Number(e.target.value) || 0
        const selectedCity = citiesList.find((c) => c.id === selectedId)

        setCityId(selectedId)
        setCity(selectedCity?.name || "")
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setError("")

        try {
            const formData = new FormData()
            formData.append("email", email)
            formData.append("phone", phone)
            formData.append("country", country)
            formData.append("state", state)
            formData.append("city", city || state)
            formData.append("postalcode", postalcode)
            formData.append("address", address)

            const result = await updateAddress(formData)

            if (result.success) {
                toast.success("Address updated successfully")
                await refreshAuth()
                router.push("/profile")
            } else {
                toast.error(result.error || "Update failed")
                setIsSubmitting(false)
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Update failed")
            setIsSubmitting(false)
        }
    }

    if (isLoading) {
        return (
            <div className="flex flex-col min-h-screen w-full items-center justify-center">
                <p className="font-400 text-l text-[#A8A8A8] font-dm-mono">Loading...</p>
            </div>
        )
    }

    return (
        <div className="flex flex-row min-h-screen flex-1">
            <div className="flex flex-col justify-end items-center w-1/2 hidden md:flex">
                <h1 className="px-10 font-700 text-8xl text-black font-thunder">
                    ALL FOR ZERO NAIRA
                </h1>
                <Image
                    src="/images/auth.svg"
                    alt="hero"
                    width={500}
                    height={500}
                    className="w-full h-auto object-contain px-10 py-5 rounded"
                />
            </div>

            <div className="flex flex-1 flex-col justify-start pt-20 items-start w-full md:w-1/2 px-5 md:px-0">
                <div className="w-full md:w-3/4 lg:w-3/4 xl:w-1/2">
                    <p className="font-400 text-l text-black font-dm-mono text-left">
                        UPDATE ADDRESS
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                    <p className="font-300 text-md text-black font-dm-mono text-left w-full border-b border-black pb-2">PICKUP/DELIVERY DETAILS</p>
                    {error && (
                        <p className="font-400 text-sm text-red-600 font-dm-mono mt-2">
                            {error}
                        </p>
                    )}

                    <label className="font-400 text-sm text-black font-dm-mono mt-2" htmlFor="email">
                        EMAIL ADDRESS
                    </label>
                    <input
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-gray-100"
                        type="email"
                        id="email"
                        name="email"
                        value={email}
                        disabled
                        readOnly
                    />

                    <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="country">
                        COUNTRY
                    </label>
                    <select
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer disabled:bg-gray-100 disabled:cursor-not-allowed"
                        id="country"
                        name="country"
                        value={countryId || ""}
                        onChange={handleCountryChange}
                        disabled={isLoadingCountries}
                        required
                    >
                        <option value="">
                            {isLoadingCountries ? "Loading countries..." : "Select Country"}
                        </option>
                        {countriesList.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    {/* State and City side by side */}
                    <div className="flex gap-2 w-full">
                        <div className="flex-1">
                            <label className="font-400 text-sm text-black font-dm-mono mt-4 block" htmlFor="state">
                                STATE
                            </label>
                            <select
                                className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer w-full disabled:bg-gray-100 disabled:cursor-not-allowed"
                                id="state"
                                name="state"
                                value={stateId || ""}
                                onChange={handleStateChange}
                                disabled={!countryId || isLoadingStates}
                                required={statesList.length > 0}
                            >
                                <option value="">
                                    {isLoadingStates ? "Loading states..." : "Select State"}
                                </option>
                                {statesList.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex-1">
                            <label className="font-400 text-sm text-black font-dm-mono mt-4 block" htmlFor="city">
                                CITY
                            </label>
                            <select
                                className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer w-full disabled:bg-gray-100 disabled:cursor-not-allowed"
                                id="city"
                                name="city"
                                value={cityId || ""}
                                onChange={handleCityChange}
                                disabled={!stateId || isLoadingCities || citiesList.length === 0}
                                required={citiesList.length > 0}
                            >
                                <option value="">
                                    {isLoadingCities
                                        ? "Loading cities..."
                                        : stateId && citiesList.length === 0
                                        ? state || "No cities listed"
                                        : "Select City"}
                                </option>
                                {citiesList.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="postalcode">
                        POSTAL CODE
                    </label>
                    <input
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none"
                        type="text"
                        id="postalcode"
                        name="postalcode"
                        placeholder="Postal Code"
                        value={postalcode}
                        onChange={(e) => setPostalcode(e.target.value)}
                        required
                    />

                    <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="phone">
                        PHONE NUMBER
                    </label>
                    <input
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none"
                        type="tel"
                        id="phone"
                        name="phone"
                        placeholder="Phone Number"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                    />

                    <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="address">
                        ADDRESS
                    </label>
                    <AddressAutocomplete
                        value={address}
                        onChange={setAddress}
                        placeholder="Start typing your address..."
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none w-full"
                    />

                    <div className="flex gap-2 mt-5">
                        <Link href="/profile" className="flex-1">
                            <button
                                className="font-400 text-sm text-black font-dm-mono bg-white border border-black py-2 cursor-pointer hover:bg-[#f5f5f5] transition-colors w-full"
                                type="button"
                            >
                                Cancel
                            </button>
                        </Link>
                        <button
                            className="font-400 text-sm text-white font-dm-mono bg-black py-2 cursor-pointer hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed flex-1"
                            type="submit"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? "Updating..." : "Update Address"}
                        </button>
                    </div>
                </form>

                <p className="mt-5 font-400 text-sm text-black font-dm-mono">
                    <Link href="/profile" className="font-400 text-sm text-black font-dm-mono underline">
                        Back to Profile
                    </Link>
                </p>
            </div>
        </div>
    )
}
