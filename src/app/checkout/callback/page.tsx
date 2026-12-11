"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useToast } from "@/contexts"
import { verifyOrderPayment } from "@/app/actions/bachs"

function CallbackContent() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const toast = useToast()
    const [verifying, setVerifying] = useState(true)
    const [status, setStatus] = useState<"success" | "failed" | "verifying">("verifying")
    const [reference, setReference] = useState<string>("")
    const hasVerifiedRef = useRef(false)

    useEffect(() => {
        if (hasVerifiedRef.current) return
        hasVerifiedRef.current = true

        const verifyPayment = async () => {
            const ref = searchParams.get("reference") || searchParams.get("ref")
            const claimIdParam = searchParams.get("claimId")

            if (!ref) {
                setStatus("failed")
                toast.error("No payment reference found")
                setVerifying(false)
                return
            }

            setReference(ref)

            try {
                let result = await verifyOrderPayment(ref, claimIdParam)

                // Retry up to 3 times if Bachs checkout session is still settling
                let attempts = 0
                while (result.status === "pending" && attempts < 3) {
                    attempts += 1
                    await new Promise((resolve) => setTimeout(resolve, 2000))
                    result = await verifyOrderPayment(ref, claimIdParam)
                }

                if (result.status === "success" && result.claimId) {
                    setStatus("success")
                    toast.success("Payment successful!")
                    setVerifying(false)

                    setTimeout(() => {
                        router.push(
                            `/checkout/shipment/${result.claimId}?reference=${encodeURIComponent(
                                result.reference || ref
                            )}`
                        )
                    }, 1500)
                } else {
                    setStatus("failed")
                    toast.error("Payment verification failed")
                    setVerifying(false)

                    const fallbackUrl =
                        result.claimId || claimIdParam
                            ? `/checkout/${result.claimId || claimIdParam}`
                            : "/profile/myStuff"
                    setTimeout(() => {
                        router.push(fallbackUrl)
                    }, 2000)
                }
            } catch (error) {
                console.error("Payment verification error:", error)
                setStatus("failed")
                toast.error(
                    error instanceof Error
                        ? error.message
                        : "Payment verification failed"
                )
                setVerifying(false)

                const fallbackUrl = claimIdParam
                    ? `/checkout/${claimIdParam}`
                    : "/profile/myStuff"
                setTimeout(() => {
                    router.push(fallbackUrl)
                }, 2000)
            }
        }

        verifyPayment()
    }, [searchParams, router, toast])

    return (
        <div className="min-h-screen bg-gradient-to-br from-white to-gray-50 text-black flex items-center justify-center p-6">
            <div className="max-w-md w-full">
                {verifying && (
                    <div className="text-center">
                        <div className="mb-8 flex justify-center">
                            <div className="relative w-20 h-20">
                                <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-black border-r-black animate-spin"></div>
                                <div className="absolute inset-2 rounded-full border-2 border-gray-200 animate-pulse"></div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="w-2 h-2 bg-black rounded-full"></div>
                                </div>
                            </div>
                        </div>
                        <h1 className="text-2xl font-bold mb-2 font-dm-mono">Verifying Payment</h1>
                        <p className="text-gray-600 font-dm-mono text-sm">
                            Please wait while we confirm your Bachs payment...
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
                                <div className="absolute inset-0 rounded-full bg-green-100 animate-in scale-in duration-500"></div>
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
                                <div className="absolute inset-0 rounded-full bg-red-100 animate-in scale-in duration-500"></div>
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

export default function CallbackPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center p-6">
                    <p className="font-dm-mono text-sm text-[#A8A8A8]">VERIFYING PAYMENT...</p>
                </div>
            }
        >
            <CallbackContent />
        </Suspense>
    )
}
