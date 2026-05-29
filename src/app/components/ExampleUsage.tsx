// // Example usage of the contexts in any component

// import { useAuth, useDevice } from '@/contexts'

// export function ExampleComponent() {
//     const { isLoggedIn, user, login, logout } = useAuth()
//     const { isMobile, isTablet, isDesktop, screenWidth } = useDevice()

//     // Example: Login a user
//     const handleLogin = () => {
//         login({
//             id: '123',
//             email: 'user@example.com',
//             name: 'John Doe'
//         })
//     }

//     return (
//         <div>
//             {/* Auth Context Usage */}
//             <div>
//                 <h2>Auth Status</h2>
//                 <p>Logged in: {isLoggedIn ? 'Yes' : 'No'}</p>
//                 {user && (
//                     <div>
//                         <p>User: {user.name}</p>
//                         <p>Email: {user.email}</p>
//                     </div>
//                 )}
//             </div>

//             {/* Device Context Usage */}
//             <div>
//                 <h2>Device Info</h2>
//                 <p>Screen Width: {screenWidth}px</p>
//                 <p>Device Type: {isMobile ? 'Mobile' : isTablet ? 'Tablet' : 'Desktop'}</p>
//             </div>

//             {/* Conditional Rendering Examples */}
//             {isMobile && <p>This only shows on mobile</p>}
//             {isDesktop && <p>This only shows on desktop</p>}

//             {isLoggedIn ? (
//                 <button onClick={logout}>Logout</button>
//             ) : (
//                 <button onClick={handleLogin}>Login</button>
//             )}
//         </div>
//     )
// }
