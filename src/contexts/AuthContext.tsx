"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import type { User } from '@prisma/client'

interface AuthContextType {
    isLoggedIn: boolean
    setIsLoggedIn: (value: boolean) => void
    user: User | null
    setUser: (user: User | null) => void
    logout: () => void
    refreshAuth: () => Promise<void>
    isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
    const [isLoggedIn, setIsLoggedIn] = useState(false)
    const [user, setUser] = useState<User | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    // Function to check/refresh auth state
    const refreshAuth = async () => {
        try {
            const res = await fetch("/api/auth/me")
            const data = await res.json()
            if (data.user) {
                setUser(data.user)
                setIsLoggedIn(true)
            } else {
                setUser(null)
                setIsLoggedIn(false)
            }
        } catch (error) {
            console.error('Auth check failed:', error)
            setUser(null)
            setIsLoggedIn(false)
        } finally {
            setIsLoading(false)
        }
    }

    // Check for existing session on mount
    useEffect(() => {
        refreshAuth()
    }, [])

    const logout = async () => {
        await fetch("/api/auth/logout", { method: "POST" })
        setUser(null)
        setIsLoggedIn(false)
    }

    return (
        <AuthContext.Provider
            value={{
                isLoggedIn,
                setIsLoggedIn,
                user,
                setUser,
                logout,
                refreshAuth,
                isLoading,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext)
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider')
    }
    return context
}
