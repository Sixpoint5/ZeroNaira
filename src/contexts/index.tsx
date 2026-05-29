"use client"

import { ReactNode } from 'react'
import { AuthProvider } from './AuthContext'
import { DeviceProvider } from './DeviceContext'
import { ToastProvider } from './ToastContext'
import Header from '@/app/components/header'

export function AppProviders({ children }: { children: ReactNode }) {
    return (
        <DeviceProvider>
            <AuthProvider>
                <ToastProvider>
                    <div className='bg-white'>
                        <Header />
                        {children}
                    </div>
                </ToastProvider>
            </AuthProvider>
        </DeviceProvider>
    )
}

// Re-export hooks for convenience
export { useAuth } from './AuthContext'
export { useDevice } from './DeviceContext'
export { useToast } from './ToastContext'
