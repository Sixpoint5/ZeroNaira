"use client"

import { useAuth, useToast } from "@/contexts"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { X } from "lucide-react"
import {
    getWalletOverview,
    withdrawToBank,
    type PayoutItemSummary,
} from "@/app/actions/bachs"
import WithdrawModal, {
    MIN_WITHDRAWAL_NAIRA,
    PAYOUT_FEE_NAIRA,
} from "@/app/components/WithdrawModal"

const ProfilePage = () => {
    const { isLoggedIn, user, isLoading, logout } = useAuth()
    const router = useRouter()
    const toast = useToast()

    const [loadingWallet, setLoadingWallet] = useState(true)
    const [availableBalance, setAvailableBalance] = useState(0)
    const [pendingBalance, setPendingBalance] = useState(0)
    const [totalWithdrawn, setTotalWithdrawn] = useState(0)
    const [bachsConfigured, setBachsConfigured] = useState(true)
    const [payouts, setPayouts] = useState<PayoutItemSummary[]>([])
    const [withdrawOpen, setWithdrawOpen] = useState(false)

    const fetchWallet = useCallback(async () => {
        setLoadingWallet(true)
        try {
            const res = await getWalletOverview()
            if (res.success) {
                setAvailableBalance(res.availableBalance ?? 0)
                setPendingBalance(res.pendingBalance ?? 0)
                setTotalWithdrawn(res.totalWithdrawn ?? 0)
                setBachsConfigured(res.bachsConfigured ?? true)
                setPayouts(res.payouts ?? [])
            }
        } catch (err) {
            console.error("Failed to fetch wallet:", err)
        } finally {
            setLoadingWallet(false)
        }
    }, [])

    useEffect(() => {
        if (!isLoading && !isLoggedIn) {
            router.push("/auth/login")
            return
        }
        if (!isLoading && isLoggedIn) {
            fetchWallet()
        }
    }, [isLoggedIn, isLoading, router, fetchWallet])

    if (isLoading) {
        return (
            <div className="flex flex-col min-h-screen w-full items-center justify-center">
                <p className="font-400 text-l text-[#A8A8A8] font-dm-mono">Loading...</p>
            </div>
        )
    }

    const handleLogout = async () => {
        await logout()
        router.push("/auth/login")
    }

    const hasBankDetails = Boolean(
        user?.accountNumber && user?.bankName && user?.accountName
    )
    const minRequiredBalance = MIN_WITHDRAWAL_NAIRA + PAYOUT_FEE_NAIRA

    const handleWithdraw = async (amountNaira: number) => {
        const res = await withdrawToBank(amountNaira)
        if (!res.success) {
            throw new Error(res.error || "WITHDRAWAL FAILED")
        }
        if (typeof res.newBalance === "number") {
            setAvailableBalance(res.newBalance)
        }
        toast.success(`NGN ${amountNaira.toLocaleString()} withdrawal initiated`)
        await fetchWallet()
    }

    const formatDate = (iso: string) =>
        new Date(iso).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        })

    const getPayoutBadgeClass = (status: string) => {
        switch (status.toLowerCase()) {
            case "success":
                return "bg-black text-white border border-black"
            case "failed":
                return "bg-white text-red-600 border border-red-600"
            default:
                return "bg-white text-black border border-[#CFCFCF]"
        }
    }

    return (
        <div className="flex flex-col min-h-screen w-full relative">
            {/* Close button */}
            <Link href="/">
                <button
                    className="absolute top-5 right-5 md:top-10 md:right-10 text-black hover:bg-gray-100 rounded-full p-2 transition-colors z-10 cursor-pointer"
                    aria-label="Close and return to homepage"
                >
                    <X size={24} />
                </button>
            </Link>

            <div className="max-w-4xl mx-auto px-5 md:px-10 py-20 flex-1 w-full flex flex-col md:flex-row items-start justify-between gap-12 lg:gap-20">
                {/* LEFT COLUMN: PROFILE, ADDRESS, BANK DETAILS */}
                <div className="flex-1 w-full flex flex-col gap-10">
                    {/* PROFILE SECTION */}
                    <div className="w-full">
                        <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">
                            PROFILE{" "}
                            <Link href="/auth/updateProfile">
                                <span className="font-400 text-l text-red-500 font-dm-mono float-right cursor-pointer hover:underline">
                                    EDIT
                                </span>
                            </Link>
                        </p>
                        <div className="mt-5">
                            <p className="font-400 text-xl text-black font-dm-mono mb-2">
                                {user?.firstname?.toUpperCase()} {user?.lastname?.toUpperCase()}
                            </p>
                            <p className="font-400 text-l text-black font-dm-mono">
                                {user?.email?.toUpperCase()}
                            </p>
                        </div>
                        <Link href="/profile/myStuff">
                            <p className="font-400 text-l text-black font-dm-mono mt-10 cursor-pointer hover:underline">
                                MY STUFF
                            </p>
                        </Link>
                    </div>

                    {/* ADDRESS SECTION */}
                    <div className="w-full">
                        <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">
                            ADDRESS{" "}
                            <Link href="/auth/updateAddress">
                                <span className="font-400 text-l text-red-500 font-dm-mono float-right cursor-pointer hover:underline">
                                    EDIT
                                </span>
                            </Link>
                        </p>
                        <div className="mt-5">
                            <p className="font-400 text-l text-black font-dm-mono">
                                {user?.address?.toUpperCase()}
                            </p>
                            {user?.phone && (
                                <p className="font-400 text-l text-black font-dm-mono mt-2">
                                    PHONE: {user.phone}
                                </p>
                            )}
                        </div>
                        <Link href="/auth/updatePassword">
                            <p className="font-400 text-l text-black font-dm-mono mt-10 cursor-pointer hover:underline">
                                CHANGE PASSWORD
                            </p>
                        </Link>
                    </div>

                    {/* BANK DETAILS SECTION */}
                    <div className="w-full">
                        <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">
                            BANK DETAILS{" "}
                            <Link href="/auth/updateBankDetails">
                                <span className="font-400 text-l text-red-500 font-dm-mono float-right cursor-pointer hover:underline">
                                    EDIT
                                </span>
                            </Link>
                        </p>
                        <div className="mt-5">
                            <p className="font-400 text-l text-black font-dm-mono">
                                {user?.accountNumber
                                    ? user.accountNumber.toUpperCase()
                                    : "NOT SET"}
                            </p>
                            <p className="font-400 text-l text-black font-dm-mono mt-2">
                                {user?.bankName ? user.bankName.toUpperCase() : "NOT SET"}
                            </p>
                            <p className="font-400 text-l text-black font-dm-mono mt-2">
                                {user?.accountName
                                    ? user.accountName.toUpperCase()
                                    : "NOT SET"}
                            </p>
                        </div>
                        <p className="font-400 text-l text-black font-dm-mono mt-10 cursor-pointer hover:underline">
                            CONTACT SUPPORT
                        </p>
                        <p
                            className="font-400 text-l text-red-500 font-dm-mono mt-10 cursor-pointer hover:underline"
                            onClick={handleLogout}
                        >
                            LOGOUT
                        </p>
                    </div>
                </div>

                {/* RIGHT COLUMN: WALLET & WITHDRAWALS */}
                <div className="w-full md:w-80 lg:w-96">
                    <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">
                        WALLET{" "}
                        <button
                            type="button"
                            onClick={fetchWallet}
                            disabled={loadingWallet}
                            className="font-400 text-xs text-black font-dm-mono float-right cursor-pointer hover:underline disabled:text-[#A8A8A8]"
                        >
                            {loadingWallet ? "SYNCING..." : "REFRESH"}
                        </button>
                    </p>

                    <div className="mt-5 border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                        <p className="font-400 text-xs text-[#A8A8A8] font-dm-mono">
                            AVAILABLE BALANCE
                        </p>
                        <p className="font-400 text-3xl text-black font-dm-mono mt-1">
                            {loadingWallet
                                ? "LOADING..."
                                : `NGN ${availableBalance.toLocaleString()}`}
                        </p>

                        {(pendingBalance > 0 || totalWithdrawn > 0) && !loadingWallet && (
                            <div className="flex flex-wrap gap-4 mt-2 text-xs font-dm-mono text-[#666]">
                                {pendingBalance > 0 && (
                                    <span>
                                        PENDING: NGN {pendingBalance.toLocaleString()}
                                    </span>
                                )}
                                {totalWithdrawn > 0 && (
                                    <span>
                                        WITHDRAWN: NGN {totalWithdrawn.toLocaleString()}
                                    </span>
                                )}
                            </div>
                        )}

                        {!bachsConfigured && !loadingWallet && (
                            <p className="font-400 text-[11px] text-[#A8A8A8] font-dm-mono mt-2">
                                LIVE PAYOUTS ACTIVATE ONCE BACHS_API_KEY IS CONFIGURED.
                            </p>
                        )}

                        <div className="mt-4">
                            {hasBankDetails ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setWithdrawOpen(true)}
                                        disabled={
                                            loadingWallet ||
                                            !bachsConfigured ||
                                            availableBalance < minRequiredBalance
                                        }
                                        className="w-full bg-black text-white py-2.5 font-dm-mono text-xs hover:bg-[#333] transition-colors cursor-pointer disabled:bg-[#999] disabled:cursor-not-allowed"
                                    >
                                        WITHDRAW TO NAIRA ACCOUNT
                                    </button>
                                    {!loadingWallet &&
                                        bachsConfigured &&
                                        availableBalance < minRequiredBalance && (
                                            <p className="font-400 text-[11px] text-[#A8A8A8] font-dm-mono mt-2">
                                                MIN WITHDRAWAL IS NGN{" "}
                                                {MIN_WITHDRAWAL_NAIRA.toLocaleString()}{" "}
                                                (+ NGN {PAYOUT_FEE_NAIRA} TRANSFER FEE).
                                            </p>
                                        )}
                                </>
                            ) : (
                                <Link
                                    href="/auth/updateBankDetails"
                                    className="block w-full bg-white text-black border border-black py-2.5 font-dm-mono text-xs text-center hover:bg-[#f5f5f5] transition-colors"
                                >
                                    ADD BANK DETAILS TO WITHDRAW
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Recent Withdrawals */}
                    {payouts.length > 0 && (
                        <div className="mt-4">
                            <p className="font-400 text-xs text-[#A8A8A8] font-dm-mono mb-2">
                                RECENT WITHDRAWALS
                            </p>
                            <div className="flex flex-col gap-2">
                                {payouts.map((payout) => (
                                    <div
                                        key={payout.id}
                                        className="flex items-center justify-between border border-[#E5E5E5] px-3 py-2 font-dm-mono"
                                    >
                                        <div>
                                            <p className="text-xs text-black">
                                                NGN {payout.amount.toLocaleString()}
                                            </p>
                                            <p className="text-[11px] text-[#A8A8A8]">
                                                {payout.bankName.toUpperCase()} ·{" "}
                                                {formatDate(payout.createdAt).toUpperCase()}
                                            </p>
                                        </div>
                                        <span
                                            className={`px-2 py-0.5 text-[10px] ${getPayoutBadgeClass(
                                                payout.status
                                            )}`}
                                        >
                                            {payout.status === "success"
                                                ? "PAID"
                                                : payout.status.toUpperCase()}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {hasBankDetails && (
                <WithdrawModal
                    open={withdrawOpen}
                    balance={availableBalance}
                    bankName={user?.bankName || ""}
                    accountNumber={user?.accountNumber || ""}
                    accountName={user?.accountName || ""}
                    onClose={() => setWithdrawOpen(false)}
                    onWithdraw={handleWithdraw}
                />
            )}

            <Image
                src="/images/profile_footer.svg"
                alt="Frame 50"
                width={100}
                height={100}
                className="w-full p-5 h-auto object-cover"
            />
        </div>
    )
}

export default ProfilePage
