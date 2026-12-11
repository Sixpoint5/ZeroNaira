"use client"

import { createContext, useContext, useState, ReactNode, useCallback, useMemo } from 'react'
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react'

type ToastType = 'success' | 'error' | 'info'

interface Toast {
    id: string
    message: string
    type: ToastType
}

interface ToastContextType {
    showToast: (message: string, type: ToastType) => void
    success: (message: string) => void
    error: (message: string) => void
    info: (message: string) => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([])

    const showToast = useCallback((message: string, type: ToastType) => {
        const id = Math.random().toString(36).substring(7)
        const newToast = { id, message, type }

        setToasts((prev) => [...prev, newToast])

        // Auto remove after 5 seconds
        setTimeout(() => {
            setToasts((prev) => prev.filter((toast) => toast.id !== id))
        }, 5000)
    }, [])

    const success = useCallback((message: string) => showToast(message, 'success'), [showToast])
    const error = useCallback((message: string) => showToast(message, 'error'), [showToast])
    const info = useCallback((message: string) => showToast(message, 'info'), [showToast])

    const removeToast = (id: string) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id))
    }

    const getToastStyles = (type: ToastType) => {
        switch (type) {
            case 'success':
                return 'bg-green-50 border-green-500 text-green-900'
            case 'error':
                return 'bg-red-50 border-red-500 text-red-900'
            case 'info':
                return 'bg-blue-50 border-blue-500 text-blue-900'
        }
    }

    const getIcon = (type: ToastType) => {
        switch (type) {
            case 'success':
                return <CheckCircle size={20} className="text-green-600" />
            case 'error':
                return <AlertCircle size={20} className="text-red-600" />
            case 'info':
                return <Info size={20} className="text-blue-600" />
        }
    }

    const contextValue = useMemo(
        () => ({ showToast, success, error, info }),
        [showToast, success, error, info]
    )

    return (
        <ToastContext.Provider value={contextValue}>
            {children}

            {/* Toast Container */}
            <div className="fixed top-5 right-5 z-50 flex flex-col gap-3 max-w-md">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`
                            ${getToastStyles(toast.type)}
                            border-l-4 p-4 rounded shadow-lg
                            animate-in slide-in-from-right duration-300
                            flex items-start gap-3
                        `}
                    >
                        <div className="flex-shrink-0 mt-0.5">
                            {getIcon(toast.type)}
                        </div>
                        <p className="flex-1 font-dm-mono text-sm font-400">
                            {toast.message}
                        </p>
                        <button
                            onClick={() => removeToast(toast.id)}
                            className="flex-shrink-0 hover:opacity-70 transition-opacity"
                            aria-label="Close notification"
                        >
                            <X size={18} />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    )
}

export function useToast() {
    const context = useContext(ToastContext)
    if (context === undefined) {
        throw new Error('useToast must be used within a ToastProvider')
    }
    return context
}
