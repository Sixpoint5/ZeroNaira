"use client"

import { useEffect, useRef, useState, FormEvent } from "react"
import { X, Check, Loader2 } from "lucide-react"

export const MIN_WITHDRAWAL_NAIRA = 1000
export const PAYOUT_FEE_NAIRA = 50

interface WithdrawModalProps {
    open: boolean
    balance: number
    bankName: string
    accountNumber: string
    accountName: string
    onClose: () => void
    onWithdraw: (amountNaira: number) => Promise<void>
}

const formatNaira = (value: number) => `NGN ${Math.floor(value).toLocaleString()}`

export default function WithdrawModal({
    open,
    balance,
    bankName,
    accountNumber,
    accountName,
    onClose,
    onWithdraw,
}: WithdrawModalProps) {
    const [rawAmount, setRawAmount] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [completedAmount, setCompletedAmount] = useState<number | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (!open) return
        setRawAmount("")
        setError(null)
        setIsSubmitting(false)
        setCompletedAmount(null)
        const focusTimer = setTimeout(() => inputRef.current?.focus(), 50)

        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !isSubmitting) onClose()
        }
        document.addEventListener("keydown", handleKey)
        document.body.style.overflow = "hidden"

        return () => {
            clearTimeout(focusTimer)
            document.removeEventListener("keydown", handleKey)
            document.body.style.overflow = ""
        }
    }, [open, onClose, isSubmitting])

    if (!open) return null

    const maxWithdrawable = Math.max(0, Math.floor(balance) - PAYOUT_FEE_NAIRA)
    const amount = Number(rawAmount.replace(/,/g, "")) || 0

    const handleAmountChange = (value: string) => {
        const digits = value.replace(/[^0-9]/g, "")
        setRawAmount(digits ? Number(digits).toLocaleString() : "")
        setError(null)
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()

        if (amount < MIN_WITHDRAWAL_NAIRA) {
            setError(`MINIMUM WITHDRAWAL IS ${formatNaira(MIN_WITHDRAWAL_NAIRA)}.`)
            return
        }

        if (amount > maxWithdrawable) {
            setError(
                `MAX WITHDRAWABLE IS ${formatNaira(maxWithdrawable)} (${formatNaira(
                    PAYOUT_FEE_NAIRA
                )} TRANSFER FEE APPLIES).`
            )
            return
        }

        setIsSubmitting(true)
        setError(null)
        try {
            await onWithdraw(amount)
            setCompletedAmount(amount)
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "WITHDRAWAL FAILED. PLEASE TRY AGAIN."
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-modal-title"
        >
            <div
                className="absolute inset-0 bg-black/50"
                onClick={isSubmitting ? undefined : onClose}
                aria-hidden="true"
            />

            <div className="relative w-full sm:max-w-md bg-white border border-black p-6 shadow-xl font-dm-mono">
                <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] pb-4">
                    <div>
                        <h2
                            id="withdraw-modal-title"
                            className="font-400 text-base text-black"
                        >
                            {completedAmount
                                ? "WITHDRAWAL INITIATED"
                                : "WITHDRAW TO BANK"}
                        </h2>
                        {!completedAmount && (
                            <p className="text-xs text-[#A8A8A8] mt-1">
                                AVAILABLE:{" "}
                                <span className="text-black">
                                    {formatNaira(balance)}
                                </span>
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        aria-label="Close"
                        className="p-1 text-black hover:bg-gray-100 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {completedAmount ? (
                    <div className="mt-6 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center border border-black bg-black text-white">
                            <Check size={22} />
                        </div>
                        <p className="mt-4 text-sm text-black">
                            <span className="font-bold">
                                {formatNaira(completedAmount)}
                            </span>{" "}
                            IS ON ITS WAY TO YOUR {bankName.toUpperCase()} ACCOUNT
                            ENDING IN {accountNumber.slice(-4)}.
                        </p>
                        <button
                            type="button"
                            onClick={onClose}
                            className="mt-6 w-full bg-black text-white py-2.5 text-xs hover:bg-[#333] transition-colors cursor-pointer"
                        >
                            DONE
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                        <div>
                            <label
                                htmlFor="withdraw-amount"
                                className="block text-xs text-black mb-1.5"
                            >
                                AMOUNT (NGN)
                            </label>
                            <div
                                className={`flex items-center border px-3 ${
                                    error ? "border-red-600" : "border-[#CFCFCF] focus-within:border-black"
                                }`}
                            >
                                <span className="text-xs text-[#A8A8A8]">NGN</span>
                                <input
                                    ref={inputRef}
                                    id="withdraw-amount"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="0"
                                    value={rawAmount}
                                    onChange={(e) =>
                                        handleAmountChange(e.target.value)
                                    }
                                    className="flex-1 min-w-0 bg-transparent px-2 py-2.5 text-lg text-black outline-none placeholder:text-[#CFCFCF]"
                                />
                                <button
                                    type="button"
                                    disabled={maxWithdrawable <= 0}
                                    onClick={() =>
                                        handleAmountChange(
                                            String(maxWithdrawable)
                                        )
                                    }
                                    className="border border-black px-2 py-0.5 text-xs text-black hover:bg-[#f5f5f5] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    MAX
                                </button>
                            </div>

                            {error ? (
                                <p className="mt-1.5 text-xs text-red-600">
                                    {error}
                                </p>
                            ) : (
                                <p className="mt-1.5 text-[11px] text-[#A8A8A8]">
                                    MIN {formatNaira(MIN_WITHDRAWAL_NAIRA)} ·{" "}
                                    {formatNaira(PAYOUT_FEE_NAIRA)} TRANSFER FEE
                                    APPLIES (MAX {formatNaira(maxWithdrawable)})
                                </p>
                            )}
                        </div>

                        <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                            <p className="text-[11px] text-[#A8A8A8]">
                                DESTINATION ACCOUNT
                            </p>
                            <p className="text-sm text-black mt-1">
                                {bankName.toUpperCase()}
                            </p>
                            <p className="text-xs text-[#666] mt-0.5">
                                {accountNumber} · {accountName.toUpperCase()}
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting || maxWithdrawable < MIN_WITHDRAWAL_NAIRA}
                            className="w-full bg-black text-white py-2.5 text-xs hover:bg-[#333] transition-colors flex items-center justify-center gap-2 disabled:bg-[#999] disabled:cursor-not-allowed cursor-pointer"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" />
                                    <span>PROCESSING...</span>
                                </>
                            ) : (
                                <span>
                                    WITHDRAW
                                    {amount > 0 ? ` ${formatNaira(amount)}` : ""}
                                </span>
                            )}
                        </button>
                    </form>
                )}
            </div>
        </div>
    )
}
