"use client"

import Image from "next/image"
import { useState, useEffect, FormEvent } from "react"
import { updateProfile } from "@/app/actions/user"
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useToast } from "@/contexts/ToastContext"

export default function UpdateProfile() {
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")
    const { isLoggedIn, user, refreshAuth, isLoading } = useAuth()
    const router = useRouter()
    const toast = useToast()

    const [draftEmail, setDraftEmail] = useState<string | null>(null)
    const [draftFirstname, setDraftFirstname] = useState<string | null>(null)
    const [draftLastname, setDraftLastname] = useState<string | null>(null)

    const newEmail = draftEmail ?? user?.email ?? ""
    const firstname = draftFirstname ?? user?.firstname ?? ""
    const lastname = draftLastname ?? user?.lastname ?? ""

    useEffect(() => {
        if (!isLoading && !isLoggedIn) {
            router.push("/auth/login")
        }
    }, [isLoading, isLoggedIn, router])

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setError("")

        try {
            const formData = new FormData()
            formData.append("newEmail", newEmail)
            formData.append("firstname", firstname)
            formData.append("lastname", lastname)

            const result = await updateProfile(formData)

            if (result.success) {
                toast.success("Profile updated successfully")
                await refreshAuth()
                router.push("/profile")
            } else {
                const msg = result.error || "Update failed"
                setError(msg)
                toast.error(msg)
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
                        UPDATE PROFILE
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-3/4 xl:w-1/2 mt-5">
                    <p className="font-300 text-md text-black font-dm-mono text-left w-full border-b border-black pb-2">PERSONAL INFORMATION</p>
                    {error && (
                        <p className="font-400 text-sm text-red-600 font-dm-mono mt-2">
                            {error}
                        </p>
                    )}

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
                        onChange={(e) => setDraftFirstname(e.target.value)}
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
                        onChange={(e) => setDraftLastname(e.target.value)}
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
                        placeholder="Email Address"
                        value={newEmail}
                        onChange={(e) => setDraftEmail(e.target.value)}
                        required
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
                            {isSubmitting ? "Updating..." : "Update Profile"}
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
