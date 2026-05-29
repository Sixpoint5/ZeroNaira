"use client"

import Image from "next/image"
import { useState, useEffect } from "react"
import { login } from "@/app/actions/user"
import { useAuth } from "@/contexts/AuthContext"
import Link from "next/link"
import { useToast } from "@/contexts/ToastContext"
import { useRouter } from "next/navigation"

export default function Login() {
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState("")
    const { isLoggedIn, refreshAuth } = useAuth()
    const toast = useToast()
    const router = useRouter()

    useEffect(() => {
        if (isLoggedIn) {
            router.push("/")
        }
    }, [isLoggedIn, router])

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setIsSubmitting(true)
        setError("")

        try {
            const formData = new FormData(e.currentTarget)
            const result = await login(formData)

            if (result.success) {
                toast.success("Login successful")
                await refreshAuth()
                router.push("/")
            } else {
                toast.error(result.error || "Login failed")
                setIsSubmitting(false)
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Login failed")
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

            <div className="flex flex-1 flex-col justify-start pt-20 md:pt-80 lg:pt-60 px-5 md:px-0 items-start w-full md:w-1/2">
                <p className="font-400 text-xl text-black font-dm-mono w-full md:w-3/4 lg:w-1/2 text-left">
                    WELCOME BACK
                </p>
                {error && (
                    <p className="font-400 text-sm text-red-600 font-dm-mono w-full md:w-3/4 lg:w-1/2 mt-2">
                        {error}
                    </p>
                )}
                <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full md:w-3/4 lg:w-1/3 mt-5">
                    <label className="font-400 text-sm text-black font-dm-mono mt-2" htmlFor="email">EMAIL ADDRESS</label>
                    <input className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none" type="email" name="email" placeholder="Email" required />
                    <label className="font-400 text-sm text-black font-dm-mono mt-8" htmlFor="password">PASSWORD</label>
                    <input className="font-400 text-sm text-black font-dm-mono border border-[#CFCFCF] px-2 py-1 outline-none" type="password" name="password" placeholder="Password" required />
                    <button className="font-400 text-sm text-white font-dm-mono mt-5 mt-5 bg-black py-2 cursor-pointer" type="submit" disabled={isSubmitting}>{isSubmitting ? "Logging in..." : "Login"}</button>
                </form>
                <p className="mt-5 font-400 text-sm text-black font-dm-mono">Don't have an account? <Link href="/auth/signup" className="font-400 text-sm text-black font-dm-mono">Register</Link></p>
            </div>
        </div>
    )
}
