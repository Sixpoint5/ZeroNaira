"use client"

import Image from "next/image"
import { useState, useEffect, useRef, FormEvent } from "react"
import { updateBankDetails, getBanks, verifyBankAccount } from "@/app/actions/user"
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useToast } from "@/contexts/ToastContext"

interface Bank {
    name: string
    code: string
    slug?: string
}

export default function UpdateBankDetails() {
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")
    const { isLoggedIn, user, refreshAuth, isLoading } = useAuth()
    const router = useRouter()
    const toast = useToast()

    // Form data
    const [email, setEmail] = useState("")
    const [accountNumber, setAccountNumber] = useState("")
    const [bankName, setBankName] = useState("")
    const [bankCode, setBankCode] = useState("")
    const [accountName, setAccountName] = useState("")

    // Verification state
    const [isVerifying, setIsVerifying] = useState(false)
    const [isVerified, setIsVerified] = useState(false)

    // Banks data
    const [banks, setBanks] = useState<Bank[]>([])
    const [isLoadingBanks, setIsLoadingBanks] = useState(true)
    const hasInitializedRef = useRef(false)

    // Load banks on mount
    useEffect(() => {
        const loadBanks = async () => {
            try {
                const banksData = await getBanks()
                if (Array.isArray(banksData)) {
                    setBanks(banksData)
                }
            } catch (err) {
                console.error("Failed to load banks:", err)
                toast.error("Failed to load banks list")
            } finally {
                setIsLoadingBanks(false)
            }
        }

        loadBanks()
    }, [toast])

    // Load user data once auth resolves
    useEffect(() => {
        if (isLoading) return
        if (!isLoggedIn) {
            router.push("/auth/login")
            return
        }

        if (user && !hasInitializedRef.current) {
            hasInitializedRef.current = true
            setEmail(user.email || "")
            setAccountNumber(user.accountNumber || "")
            setBankName(user.bankName || "")
            setBankCode(user.bankCode || "")
            setAccountName(user.accountName || "")
            if (user.accountNumber && user.bankName && user.accountName) {
                setIsVerified(true)
            }
        }
    }, [isLoggedIn, user, router, isLoading])

    // Match bankCode by bankName if user didn't have bankCode saved yet
    useEffect(() => {
        if (!bankCode && bankName && banks.length > 0) {
            const match = banks.find(
                (b) =>
                    b.name.toLowerCase().includes(bankName.toLowerCase()) ||
                    bankName.toLowerCase().includes(b.name.toLowerCase())
            )
            if (match) {
                setBankCode(match.code)
            }
        }
    }, [bankCode, bankName, banks])

    const handleBankChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedBank = banks.find((b) => b.code === e.target.value)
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
        } catch {
            toast.error("Failed to verify account")
            setIsVerified(false)
        } finally {
            setIsVerifying(false)
        }
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()

        if (!isVerified) {
            setError("Please verify your bank account before updating")
            return
        }

        setIsSubmitting(true)
        setError("")

        try {
            const formData = new FormData()
            formData.append("email", email)
            formData.append("accountNumber", accountNumber)
            formData.append("bankName", bankName)
            formData.append("bankCode", bankCode)
            formData.append("accountName", accountName)

            const result = await updateBankDetails(formData)

            if (result.success) {
                toast.success("Bank details updated successfully")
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
                        UPDATE BANK DETAILS
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                    <p className="font-300 text-md text-black font-dm-mono text-left w-full border-b border-black pb-2">PAYMENT INFORMATION</p>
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

                    <label className="font-400 text-sm text-black font-dm-mono mt-4" htmlFor="bankName">
                        BANK NAME
                    </label>
                    <select
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-white cursor-pointer disabled:bg-gray-100 disabled:cursor-not-allowed"
                        id="bankName"
                        name="bankName"
                        value={bankCode}
                        onChange={handleBankChange}
                        disabled={isLoadingBanks}
                        required
                    >
                        <option value="">{isLoadingBanks ? "Loading banks..." : "Select Bank"}</option>
                        {banks.map((bank) => (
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
                            disabled={isSubmitting || !isVerified}
                        >
                            {isSubmitting ? "Updating..." : "Update Bank Details"}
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
