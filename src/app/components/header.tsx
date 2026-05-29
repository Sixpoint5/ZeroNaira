"use client"

import { useAuth, useDevice } from "@/contexts"
import { Menu, X } from "lucide-react"
import { useState } from "react"
import Link from "next/link"
import Image from "next/image"

const Header = () => {
    const { isLoggedIn, user } = useAuth()
    const { isMobile } = useDevice()
    const [isMenuOpen, setIsMenuOpen] = useState(false)

    return (
        <>
            <div className="flex justify-between items-center px-10 md:px-10 lg:px-10 xl:px-80 2xl:px-100 py-5">
                <Link href="/"><h1 className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">
                    ZERONAIRASTORE
                </h1></Link>

                {/* Desktop Menu */}
                {!isMobile && (
                    <div className="flex gap-5 justify-center items-center">
                        <p className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">ABOUT</p>
                        {
                            isLoggedIn ?
                                <Link href="/profile"><div className="flex gap-2 justify-center items-center">
                                    <Image src="/images/setting.svg" alt="Setting" width={20} height={20} />
                                    <p className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">{user?.firstname?.toUpperCase()}'S PROFILE</p>
                                </div></Link>
                                :
                                <Link href="/auth/login"><p className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">LOG IN</p></Link>
                        }
                        <Link href={isLoggedIn ? "/listItem" : "/auth/login"}><button className="bg-black text-sm text-white px-5 py-1 rounded-full border border-solid border-[#D9D9D9] cursor-pointer">LIST AN ITEM</button></Link>
                    </div>
                )}

                {/* Mobile Hamburger Icon */}
                {isMobile && (
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        className="text-black"
                        aria-label="Toggle menu"
                    >
                        {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                )}
            </div>

            {/* Mobile Menu Panel */}
            {isMobile && isMenuOpen && (
                <div className="fixed inset-0 bg-white z-50 flex flex-col">
                    {/* Mobile Menu Header */}
                    <div className="flex justify-between items-center px-6 py-5 border-b border-gray-200">
                        <Link href="/"><h1 className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">
                            ZERONAIRASTORE
                        </h1></Link>
                        <button
                            onClick={() => setIsMenuOpen(false)}
                            className="text-black"
                            aria-label="Close menu"
                        >
                            <X size={24} />
                        </button>
                    </div>

                    {/* Mobile Menu Items */}
                    <div className="flex flex-col gap-6 px-6 py-8">
                        <p className="font-400 text-lg text-[#1E1E1E] font-dm-mono cursor-pointer">ABOUT</p>
                        {
                            isLoggedIn ?
                                <Link href="/profile"><div className="flex gap-2 justify-center items-center">
                                    <Image src="/images/setting.svg" alt="Setting" width={20} height={20} />
                                    <p className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">{user?.firstname?.toUpperCase()}'S PROFILE</p>
                                </div></Link>
                                :
                                <Link href="/auth/login"><p className="font-400 text-sm text-[#1E1E1E] font-dm-mono cursor-pointer">LOG IN</p></Link>
                        }
                        <Link href={isLoggedIn ? "/listItem" : "/auth/login"}><button className="bg-black text-sm text-white px-5 py-3 rounded-full border border-solid border-[#D9D9D9] cursor-pointer w-full">
                            LIST AN ITEM
                        </button></Link>
                    </div>
                </div>
            )}
        </>
    )
}

export default Header