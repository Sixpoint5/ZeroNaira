"use client"

import Image from "next/image"
import { useState, FormEvent } from "react"
import { signup, getBanks, verifyBankAccount } from "@/app/actions/user"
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

// Password strength calculation
function calculatePasswordStrength(password: string): number {
    let strength = 0

    if (password.length >= 8) strength++
    if (password.length >= 12) strength++
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++
    if (/\d/.test(password)) strength++
    if (/[^a-zA-Z0-9]/.test(password)) strength++

    return Math.min(strength, 4)
}

// Get color based on strength
function getStrengthColor(index: number, strength: number): string {
    if (index >= strength) return "#E5E5E5" // Gray for inactive bars

    if (strength === 1) return "#EF4444" // Red - weak
    if (strength === 2) return "#F59E0B" // Orange - fair
    if (strength === 3) return "#EAB308" // Yellow - good
    return "#22C55E" // Green - strong
}

export default function Signup() {
    const [step, setStep] = useState(1)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")

    // Step 1 data
    const [firstname, setFirstname] = useState("")
    const [lastname, setLastname] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")

    // Step 2 data
    const [countryId, setCountryId] = useState<number>(0)
    const [stateId, setStateId] = useState<number>(0)
    const [cityId, setCityId] = useState<number>(0)
    const [country, setCountry] = useState("")
    const [state, setState] = useState("")
    const [city, setCity] = useState("")
    const [postalcode, setPostalcode] = useState("")
    const [phone, setPhone] = useState("")
    const [address, setAddress] = useState("")

    // Step 3 data
    const [accountNumber, setAccountNumber] = useState("")
    const [bankName, setBankName] = useState("")
    const [bankCode, setBankCode] = useState("")
    const [accountName, setAccountName] = useState("")
    const [isVerifying, setIsVerifying] = useState(false)
    const [isVerified, setIsVerified] = useState(false)
    const [acceptedTerms, setAcceptedTerms] = useState(false)

    // Location data
    const [countriesList, setCountriesList] = useState<any[]>([])
    const [statesList, setStatesList] = useState<any[]>([])
    const [citiesList, setCitiesList] = useState<any[]>([])

    // Bank data
    const [banksList, setBanksList] = useState<any[]>([])
    const { isLoggedIn, refreshAuth } = useAuth()
    const router = useRouter()
    const toast = useToast()

    if (isLoggedIn) {
        router.push("/")
    }

    const passwordStrength = calculatePasswordStrength(password)

    // Load countries when step 2 is reached
    const handleStep1Submit = async (e: FormEvent) => {
        e.preventDefault()
        if (firstname && lastname && email && password && passwordStrength >= 2) {
            // Load countries
            const countries = await GetCountries()
            setCountriesList(countries)
            setStep(2)
        }
    }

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

    const handleStep2Submit = async (e: FormEvent) => {
        e.preventDefault()
        // Load banks for step 3
        const banks = await getBanks()
        if (banks && Array.isArray(banks)) {
            setBanksList(banks)
        }
        setStep(3)
    }

    const handleBankChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedBank = banksList.find((b) => b.code === e.target.value)
        setBankCode(e.target.value)
        setBankName(selectedBank?.name || "")
        setIsVerified(false)
        setAccountName("")
    }

    const handleVerifyAccount = async () => {
        if (!accountNumber || !bankCode) {
            toast.error("Please enter account number and select a bank")
            return
        }

        setIsVerifying(true)
        try {
            const result = await verifyBankAccount(accountNumber, bankCode)
            if (result.status && result.data) {
                setAccountName(result.data.account_name)
                setIsVerified(true)
                toast.success("Account verified successfully")
            } else {
                toast.error(result.message || "Failed to verify account")
                setIsVerified(false)
            }
        } catch (err) {
            toast.error("Failed to verify account")
            setIsVerified(false)
        } finally {
            setIsVerifying(false)
        }
    }

    const handleStep3Submit = async (e: FormEvent) => {
        e.preventDefault()
        if (!acceptedTerms) {
            setError("Please accept the terms and conditions")
            return
        }

        if (!isVerified) {
            setError("Please verify your bank account")
            return
        }

        setIsSubmitting(true)
        setError("")

        try {
            // Create FormData and submit
            const formData = new FormData()
            formData.append("firstname", firstname)
            formData.append("lastname", lastname)
            formData.append("email", email)
            formData.append("password", password)
            formData.append("phone", phone)
            formData.append("country", country)
            formData.append("state", state)
            formData.append("city", city)
            formData.append("postalcode", postalcode)
            formData.append("address", address)
            formData.append("accountNumber", accountNumber)
            formData.append("bankName", bankName)
            formData.append("accountName", accountName)

            const result = await signup(formData)

            if (result.success) {
                // Refresh auth state after successful signup
                toast.success("Signup successful")
                await refreshAuth()
                router.push("/")
            } else {
                toast.error(result.error || "Signup failed")
                setIsSubmitting(false)
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Signup failed")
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
                        JOIN ZERONAIRASTORE <span className="font-300 font-dm-mono text-[#CFCFCF] text-right float-right">STEP {step} / 3</span>
                    </p>
                </div>

                {/* Step 1: Personal Info */}
                {step === 1 && (
                    <form onSubmit={handleStep1Submit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                        <label className="font-400 text-sm text-black font-dm-mono mt-2" htmlFor="firstname">
                            FIRST NAME
                        </label>
                        <input
                            className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none"
                            type="text"
                            id="firstname"
                            name="firstname"
                            placeholder="First Name"
                            value={firstname}
                            onChange={(e) => setFirstname(e.target.value)}
                            required
                        />

                        <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="lastname">
                            LAST NAME
                        </label>
                        <input
                            className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none"
                            type="text"
                            id="lastname"
                            name="lastname"
                            placeholder="Last Name"
                            value={lastname}
                            onChange={(e) => setLastname(e.target.value)}
                            required
                        />

                        <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="email">
                            EMAIL ADDRESS
                        </label>
                        <input
                            className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none"
                            type="email"
                            id="email"
                            name="email"
                            placeholder="Email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />

                        <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="password">
                            PASSWORD
                        </label>
                        <input
                            className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none"
                            type="password"
                            id="password"
                            name="password"
                            placeholder="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />

                        {/* Password Strength Indicator */}
                        <div className="flex gap-1 mt-2">
                            {[0, 1, 2, 3].map((index) => (
                                <div
                                    key={index}
                                    className="h-1 flex-1 transition-colors duration-300"
                                    style={{ backgroundColor: getStrengthColor(index, passwordStrength) }}
                                ></div>
                            ))}
                        </div>
                        <p className="font-400 text-xs text-[#666] font-dm-mono mt-1">
                            {passwordStrength === 0 && "Enter a password"}
                            {passwordStrength === 1 && "Weak password"}
                            {passwordStrength === 2 && "Fair password"}
                            {passwordStrength === 3 && "Good password"}
                            {passwordStrength === 4 && "Strong password"}
                        </p>

                        <button
                            className="font-400 text-sm text-white font-dm-mono mt-5 bg-black py-2 cursor-pointer hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed"
                            type="submit"
                            disabled={passwordStrength < 2}
                        >
                            Continue
                        </button>
                    </form>
                )}

                {/* Step 2: Address Info */}
                {step === 2 && (
                    <form onSubmit={handleStep2Submit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                        <p className="font-300 text-md text-black font-dm-mono text-left w-full border-b border-black pb-2">PICKUP/DELIVERY DETAILS</p>
                        {error && (
                            <p className="font-400 text-sm text-red-600 font-dm-mono mt-2">
                                {error}
                            </p>
                        )}

                        <label className="font-400 text-sm text-black font-dm-mono mt-2" htmlFor="country">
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
                            <button
                                className="font-400 text-sm text-black font-dm-mono bg-white border border-black py-2 cursor-pointer hover:bg-[#f5f5f5] transition-colors flex-1"
                                type="button"
                                onClick={() => setStep(1)}
                            >
                                Back
                            </button>
                            <button
                                className="font-400 text-sm text-white font-dm-mono bg-black py-2 cursor-pointer hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed flex-1"
                                type="submit"
                                disabled={isSubmitting}
                            >
                                Next
                            </button>
                        </div>
                    </form>
                )}

                {/* Step 3: Bank Account Info */}
                {step === 3 && (
                    <form onSubmit={handleStep3Submit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                        <p className="font-300 text-md text-black font-dm-mono text-left w-full border-b border-black pb-2">BANK ACCOUNT DETAILS</p>
                        {error && (
                            <p className="font-400 text-sm text-red-600 font-dm-mono mt-2">
                                {error}
                            </p>
                        )}

                        <label className="font-400 text-sm text-black font-dm-mono mt-2" htmlFor="bankName">
                            BANK NAME
                        </label>
                        <select
                            className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer"
                            id="bankName"
                            name="bankName"
                            value={bankCode}
                            onChange={handleBankChange}
                            required
                        >
                            <option value="">Select Bank</option>
                            {banksList.map((bank) => (
                                <option key={bank.code} value={bank.code}>
                                    {bank.name}
                                </option>
                            ))}
                        </select>

                        <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="accountNumber">
                            ACCOUNT NUMBER
                        </label>
                        <div className="flex gap-2">
                            <input
                                className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none flex-1"
                                type="text"
                                id="accountNumber"
                                name="accountNumber"
                                placeholder="Account Number"
                                value={accountNumber}
                                onChange={(e) => {
                                    setAccountNumber(e.target.value)
                                    setIsVerified(false)
                                    setAccountName("")
                                }}
                                maxLength={10}
                                required
                            />
                            <button
                                type="button"
                                onClick={handleVerifyAccount}
                                disabled={isVerifying || !accountNumber || !bankCode || accountNumber.length !== 10}
                                className="font-400 text-sm text-white font-dm-mono bg-black px-4 py-1 cursor-pointer hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed"
                            >
                                {isVerifying ? "Verifying..." : "Verify"}
                            </button>
                        </div>

                        {isVerified && accountName && (
                            <div className="mt-2 p-2 bg-green-50 border border-green-200">
                                <p className="font-400 text-sm text-green-700 font-dm-mono">
                                    ✓ Account Name: {accountName}
                                </p>
                            </div>
                        )}

                        {/* Terms and Conditions */}
                        <div className="flex items-start gap-2 mt-4">
                            <input
                                type="checkbox"
                                id="terms"
                                checked={acceptedTerms}
                                onChange={(e) => setAcceptedTerms(e.target.checked)}
                                className="mt-1 cursor-pointer"
                            />
                            <label htmlFor="terms" className="font-400 text-xs text-black font-dm-mono cursor-pointer">
                                ACCEPT <Link href="/terms" className="underline">TERMS AND CONDITIONS</Link>
                            </label>
                        </div>

                        <div className="flex gap-2 mt-5">
                            <button
                                className="font-400 text-sm text-black font-dm-mono bg-white border border-black py-2 cursor-pointer hover:bg-[#f5f5f5] transition-colors flex-1"
                                type="button"
                                onClick={() => setStep(2)}
                            >
                                Back
                            </button>
                            <button
                                className="font-400 text-sm text-white font-dm-mono bg-black py-2 cursor-pointer hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed flex-1"
                                type="submit"
                                disabled={isSubmitting || !acceptedTerms || !isVerified}
                            >
                                {isSubmitting ? "Creating Account..." : "Create Account"}
                            </button>
                        </div>
                    </form>
                )}

                <p className="mt-5 font-400 text-sm text-black font-dm-mono">
                    Already have an account?{" "}
                    <Link href="/auth/login" className="font-400 text-sm text-black font-dm-mono underline">
                        Login
                    </Link>
                </p>
            </div>
        </div>
    )
}
