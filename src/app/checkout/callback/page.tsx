"use client"

import { useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useToast } from "@/contexts"
import { verifyTransaction } from "@/app/actions/paystack"

export default function CallbackPage() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const toast = useToast()
    const [verifying, setVerifying] = useState(true)
    const [status, setStatus] = useState<"success" | "failed" | "verifying">("verifying")
    const [reference, setReference] = useState<string>("")

    useEffect(() => {
        const verifyPayment = async () => {
            try {
                const ref = searchParams.get("reference")

                if (!ref) {
                    setStatus("failed")
                    toast.error("No payment reference found")
                    setVerifying(false)
                    return
                }

                setReference(ref)

                // Verify the transaction with Paystack
                const result = await verifyTransaction(ref)

                if (result.status === "success") {
                    setStatus("success")
                    toast.success("Payment successful!")

                    // Redirect to shipment page after 1.5 seconds
                    setTimeout(() => {
                        router.push(`/checkout/shipment/${result.metadata.claim_id}?reference=${ref}`)
                    }, 1500)
                } else {
                    setStatus("failed")
                    toast.error("Payment verification failed")

                    // Redirect to checkout after 2 seconds
                    setTimeout(() => {
                        router.back()
                    }, 2000)
                }
            } catch (error) {
                console.error("Payment verification error:", error)
                setStatus("failed")
                toast.error(error instanceof Error ? error.message : "Payment verification failed")

                // Redirect to checkout after 2 seconds
                setTimeout(() => {
                    router.back()
                }, 2000)
            } finally {
                setVerifying(false)
            }
        }

        verifyPayment()
    }, [searchParams, router, toast])

    return (
        <div className="min-h-screen bg-gradient-to-br from-white to-gray-50 flex items-center justify-center p-6">
            <div className="max-w-md w-full">
                {verifying && (
                    <div className="text-center">
                        <div className="mb-8 flex justify-center">
                            <div className="relative w-20 h-20">
                                {/* Outer rotating circle */}
                                <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-black border-r-black animate-spin"></div>
                                {/* Inner pulsing circle */}
                                <div className="absolute inset-2 rounded-full border-2 border-gray-200 animate-pulse"></div>
                                {/* Center dot */}
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="w-2 h-2 bg-black rounded-full"></div>
                                </div>
                            </div>
                        </div>
                        <h1 className="text-2xl font-bold mb-2 font-dm-mono">Verifying Payment</h1>
                        <p className="text-gray-600 font-dm-mono text-sm">
                            Please wait while we verify your payment...
                        </p>
                        {reference && (
                            <p className="text-gray-400 font-dm-mono text-xs mt-4">
                                Reference: {reference}
                            </p>
                        )}
                    </div>
                )}

                {status === "success" && !verifying && (
                    <div className="text-center animate-in fade-in duration-500">
                        <div className="mb-8 flex justify-center">
                            <div className="relative w-20 h-20">
                                {/* Success circle background */}
                                <div className="absolute inset-0 rounded-full bg-green-100 animate-in scale-in duration-500"></div>
                                {/* Checkmark */}
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <svg
                                        className="w-10 h-10 text-green-600 animate-in scale-in duration-700"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        strokeWidth={2}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                </div>
                            </div>
                        </div>
                        <h1 className="text-2xl font-bold mb-2 text-green-600 font-dm-mono">Payment Successful!</h1>
                        <p className="text-gray-600 mb-6 font-dm-mono text-sm">
                            Your payment has been verified. Proceeding to shipment setup...
                        </p>
                        <div className="flex justify-center">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-black rounded-full animate-bounce" style={{ animationDelay: "0s" }}></div>
                                <div className="w-2 h-2 bg-black rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                                <div className="w-2 h-2 bg-black rounded-full animate-bounce" style={{ animationDelay: "0.4s" }}></div>
                            </div>
                        </div>
                    </div>
                )}

                {status === "failed" && !verifying && (
                    <div className="text-center animate-in fade-in duration-500">
                        <div className="mb-8 flex justify-center">
                            <div className="relative w-20 h-20">
                                {/* Error circle background */}
                                <div className="absolute inset-0 rounded-full bg-red-100 animate-in scale-in duration-500"></div>
                                {/* X mark */}
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <svg
                                        className="w-10 h-10 text-red-600 animate-in scale-in duration-700"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        strokeWidth={2}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M6 18L18 6M6 6l12 12"
                                        />
                                    </svg>
                                </div>
                            </div>
                        </div>
                        <h1 className="text-2xl font-bold mb-2 text-red-600 font-dm-mono">Payment Failed</h1>
                        <p className="text-gray-600 mb-6 font-dm-mono text-sm">
                            Your payment could not be verified. Redirecting back to checkout...
                        </p>
                        <div className="flex justify-center">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-black rounded-full animate-bounce" style={{ animationDelay: "0s" }}></div>
                                <div className="w-2 h-2 bg-black rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                                <div className="w-2 h-2 bg-black rounded-full animate-bounce" style={{ animationDelay: "0.4s" }}></div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
