"use client"

import Image from "next/image"
import { useState, useEffect, FormEvent } from "react"
import { ChangePassword } from "@/app/actions/user"
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useToast } from "@/contexts/ToastContext"

export default function UpdatePassword() {
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")
    const { isLoggedIn, user, isLoading, refreshAuth } = useAuth()
    const router = useRouter()
    const toast = useToast()

    useEffect(() => {
        if (!isLoading && !isLoggedIn) {
            router.push("/auth/login")
        }
    }, [isLoading, isLoggedIn, router])

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setIsSubmitting(true)
        setError("")

        try {
            const formData = new FormData(e.currentTarget)
            const result = await ChangePassword(formData)

            if (result.success) {
                toast.success("Password changed successfully")
                await refreshAuth()
                router.push("/profile")
            } else {
                const msg = result.error || "Change password failed"
                setError(msg)
                toast.error(msg)
                setIsSubmitting(false)
            }
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Change password failed"
            )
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

            <div className="flex flex-1 flex-col justify-start pt-20 md:pt-80 lg:pt-60 px-5 md:px-0 items-start w-full md:w-1/2">
                <p className="font-400 text-xl text-black font-dm-mono w-full md:w-3/4 lg:w-1/2 text-left">
                    UPDATE YOUR PASSWORD
                </p>
                {error && (
                    <p className="font-400 text-sm text-red-600 font-dm-mono w-full md:w-3/4 lg:w-1/2 mt-2">
                        {error}
                    </p>
                )}
                <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                    <label className="font-400 text-sm text-black font-dm-mono mt-2" htmlFor="email">EMAIL ADDRESS</label>
                    <input
                        className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none bg-gray-100"
                        type="email"
                        id="email"
                        name="email"
                        value={user?.email || ""}
                        disabled
                        readOnly
                    />
                    <label className="font-400 text-sm text-black font-dm-mono mt-8" htmlFor="oldPassword">OLD PASSWORD</label>
                    <input className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none" type="password" id="oldPassword" name="oldPassword" placeholder="Old Password" required />
                    <label className="font-400 text-sm text-black font-dm-mono mt-8" htmlFor="newPassword">NEW PASSWORD</label>
                    <input className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none" type="password" id="newPassword" name="newPassword" placeholder="New Password (min 8 chars)" minLength={8} required />
                    <button className="font-400 text-sm text-white font-dm-mono mt-5 bg-black py-2 cursor-pointer hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed" type="submit" disabled={isSubmitting}>{isSubmitting ? "Updating..." : "Update Password"}</button>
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
