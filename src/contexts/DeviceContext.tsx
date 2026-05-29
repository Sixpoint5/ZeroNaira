"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface DeviceContextType {
    isMobile: boolean
    isTablet: boolean
    isDesktop: boolean
    screenWidth: number
}

const DeviceContext = createContext<DeviceContextType | undefined>(undefined)

export function DeviceProvider({ children }: { children: ReactNode }) {
    const [screenWidth, setScreenWidth] = useState(0)

    useEffect(() => {
        // Set initial width
        setScreenWidth(window.innerWidth)

        // Handle resize
        const handleResize = () => {
            setScreenWidth(window.innerWidth)
        }

        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    // Define breakpoints
    const isMobile = screenWidth < 768
    const isTablet = screenWidth >= 768 && screenWidth < 1024
    const isDesktop = screenWidth >= 1024

    return (
        <DeviceContext.Provider
            value={{
                isMobile,
                isTablet,
                isDesktop,
                screenWidth,
            }}
        >
            {children}
        </DeviceContext.Provider>
    )
}

export function useDevice() {
    const context = useContext(DeviceContext)
    if (context === undefined) {
        throw new Error('useDevice must be used within a DeviceProvider')
    }
    return context
}
