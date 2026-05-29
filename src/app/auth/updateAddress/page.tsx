"use client"

import Image from "next/image"
import { useState, useEffect, FormEvent } from "react"
import { updateAddress } from "@/app/actions/user"
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import {
    GetCountries,
    GetState,
    GetCity,
} from "react-country-state-city"
import { useRouter } from "next/navigation"
import { useToast } from "@/contexts/ToastContext"
import AddressAutocomplete from "@/app/components/AddressAutocomplete"

export default function UpdateAddress() {
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")
    const { isLoggedIn, user, refreshAuth } = useAuth()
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

    // Location data
    const [countriesList, setCountriesList] = useState<any[]>([])
    const [statesList, setStatesList] = useState<any[]>([])
    const [citiesList, setCitiesList] = useState<any[]>([])

    // Load countries and populate user data on mount
    useEffect(() => {
        const loadData = async () => {
            if (!isLoggedIn) {
                router.push("/auth/login")
                return
            }

            // Pre-populate with user's current data
            if (user) {
                setEmail(user.email || "")
                setAddress(user.address || "")
                setPostalcode(user.postalcode || "")
                setPhone(user.phone || "")
            }

            // Load countries
            const countries = await GetCountries()
            setCountriesList(countries)

            // If user has existing location data, try to pre-select it
            if (user?.country) {
                const userCountry = countries.find((c: any) => c.name === user.country)
                if (userCountry) {
                    setCountryId(userCountry.id)
                    setCountry(userCountry.name)

                    // Load states for the country
                    const states = await GetState(userCountry.id)
                    setStatesList(states)

                    if (user?.state) {
                        const userState = states.find((s: any) => s.name === user.state)
                        if (userState) {
                            setStateId(userState.id)
                            setState(userState.name)

                            // Load cities for the state
                            const cities = await GetCity(userCountry.id, userState.id)
                            setCitiesList(cities)

                            if (user?.city) {
                                const userCity = cities.find((c: any) => c.name === user.city)
                                if (userCity) {
                                    setCityId(userCity.id)
                                    setCity(userCity.name)
                                }
                            }
                        }
                    }
                }
            }
        }

        loadData()
    }, [isLoggedIn, user, router])

    const handleCountryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = parseInt(e.target.value)
        const selectedCountry = countriesList.find((c) => c.id === selectedId)

        setCountryId(selectedId)
        setCountry(selectedCountry?.name || "")

        // Reset state and city
        setStateId(0)
        setState("")
        setCityId(0)
        setCity("")
        setCitiesList([])

        // Load states for selected country
        if (selectedId) {
            const states = await GetState(selectedId)
            setStatesList(states)
        } else {
            setStatesList([])
        }
    }

    const handleStateChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = parseInt(e.target.value)
        const selectedState = statesList.find((s) => s.id === selectedId)

        setStateId(selectedId)
        setState(selectedState?.name || "")

        // Reset city
        setCityId(0)
        setCity("")

        // Load cities for selected state
        if (selectedId) {
            const cities = await GetCity(countryId, selectedId)
            setCitiesList(cities)
        } else {
            setCitiesList([])
        }
    }

    const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = parseInt(e.target.value)
        const selectedCity = citiesList.find((c) => c.id === selectedId)

        setCityId(selectedId)
        setCity(selectedCity?.name || "")
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setError("")

        try {
            // Create FormData and submit
            const formData = new FormData()
            formData.append("email", email)
            formData.append("phone", phone)
            formData.append("country", country)
            formData.append("state", state)
            formData.append("city", city)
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
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer"
                        id="country"
                        name="country"
                        value={countryId}
                        onChange={handleCountryChange}
                        required
                    >
                        <option value="">Select Country</option>
                        {countriesList.map((country) => (
                            <option key={country.id} value={country.id}>
                                {country.name}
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
                                className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer w-full"
                                id="state"
                                name="state"
                                value={stateId}
                                onChange={handleStateChange}
                                disabled={!countryId}
                                required
                            >
                                <option value="">Select State</option>
                                {statesList.map((state) => (
                                    <option key={state.id} value={state.id}>
                                        {state.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex-1">
                            <label className="font-400 text-sm text-black font-dm-mono mt-4 block" htmlFor="city">
                                CITY
                            </label>
                            <select
                                className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer w-full"
                                id="city"
                                name="city"
                                value={cityId}
                                onChange={handleCityChange}
                                disabled={!stateId}
                                required
                            >
                                <option value="">Select City</option>
                                {citiesList.map((city) => (
                                    <option key={city.id} value={city.id}>
                                        {city.name}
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
