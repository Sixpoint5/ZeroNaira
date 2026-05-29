"use client"

import { useAuth } from "@/contexts"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { X } from "lucide-react"

const ProfilePage = () => {
    const { isLoggedIn, user, isLoading, logout } = useAuth()
    const router = useRouter()

    useEffect(() => {
        // Only redirect if we're not loading and user is not logged in
        if (!isLoading && !isLoggedIn) {
            router.push("/auth/login")
        }
    }, [isLoggedIn, isLoading, router])

    // Show loading state while checking authentication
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

    return (
        <div className="flex flex-col min-h-screen w-full relative">
            {/* Close button */}
            <Link href="/">
                <button
                    className="absolute top-5 right-5 md:top-10 md:right-10 lg:right-10 xl:right-80 2xl:right-100 text-black hover:bg-gray-100 rounded-full p-2 transition-colors z-10"
                    aria-label="Close and return to homepage"
                >
                    <X size={24} />
                </button>
            </Link>

            <div className="flex flex-col gap-5 items-center md:px-10 lg:px-10 xl:px-80 2xl:px-100 py-20 flex-1 w-full">
                <div className="xl:w-1/3 w-11/12 lg:w-1/2 md:w-1/2 2xl:w-1/3">
                    <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">PROFILE <Link href="/auth/updateProfile"><span className="font-400 text-l text-red-500 font-dm-mono float-right cursor-pointer hover:underline">EDIT</span></Link></p>
                    <div className="mt-5">
                        <p className="font-400 text-xl text-black font-dm-mono mb-2">{user?.firstname?.toUpperCase()} {user?.lastname?.toUpperCase()}</p>
                        <p className="font-400 text-l text-black font-dm-mono">{user?.email?.toUpperCase()}</p>
                    </div>
                    <Link href="/profile/myStuff"><p className="font-400 text-l text-black font-dm-mono mt-15 cursor-pointer hover:underline">MY STUFF</p></Link>
                </div>
                <div className="xl:w-1/3 w-11/12 lg:w-1/2 md:w-1/2 2xl:w-1/3 mt-5">
                    <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">ADDRESS <Link href="/auth/updateAddress"><span className="font-400 text-l text-red-500 font-dm-mono float-right cursor-pointer hover:underline">EDIT</span></Link></p>
                    <div className="mt-5">
                        <p className="font-400 text-l text-black font-dm-mono">{user?.address?.toUpperCase()}</p>
                        {user?.phone && <p className="font-400 text-l text-black font-dm-mono mt-2">PHONE: {user.phone}</p>}
                    </div>
                    <Link href="/auth/updatePassword">
                        <p className="font-400 text-l text-black font-dm-mono mt-10 cursor-pointer hover:underline">CHANGE PASSWORD</p>
                    </Link>
                </div>
                <div className="xl:w-1/3 w-11/12 lg:w-1/2 md:w-1/2 2xl:w-1/3 mt-5">
                    <p className="font-400 text-l text-[#A8A8A8] font-dm-mono border-b border-[#A8A8A8] pb-2">BANK DETAILS <Link href="/auth/updateBankDetails"><span className="font-400 text-l text-red-500 font-dm-mono float-right cursor-pointer hover:underline">EDIT</span></Link></p>
                    <div className="mt-5">
                        <p className="font-400 text-l text-black font-dm-mono">{user?.accountNumber ? user.accountNumber.toUpperCase() : 'NOT SET'}</p>
                        <p className="font-400 text-l text-black font-dm-mono mt-2">{user?.bankName ? user.bankName.toUpperCase() : 'NOT SET'}</p>
                        <p className="font-400 text-l text-black font-dm-mono mt-2">{user?.accountName ? user.accountName.toUpperCase() : 'NOT SET'}</p>
                    </div>
                    <p className="font-400 text-l text-black font-dm-mono mt-10 cursor-pointer hover:underline">CONTACT SUPPORT</p>
                    <p className="font-400 text-l text-red-500 font-dm-mono mt-10 cursor-pointer hover:underline" onClick={handleLogout}>LOGOUT</p>
                </div>
            </div>
            <Image src="/images/profile_footer.svg" alt="Frame 50" width={100} height={100} className="w-full p-5 h-auto object-cover" />
        </div>
    )
}

export default ProfilePage