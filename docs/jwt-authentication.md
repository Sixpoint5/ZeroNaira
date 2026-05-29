# JWT Authentication Implementation

## Overview
This document explains the JWT (JSON Web Token) authentication system implemented in the ZeroNairaStore application.

## Architecture

### 1. JWT Utility Library (`src/lib/jwt.ts`)
- **`generateToken(payload)`**: Creates a JWT token with user information
- **`verifyToken(token)`**: Validates and decodes JWT tokens
- Token expiration: 7 days
- Secret key: Stored in `.env` as `JWT_SECRET`

### 2. Authentication Flow

#### **Login Flow** (`src/app/actions/user.ts`)
1. User submits email and password
2. Server validates credentials against database
3. If valid, generates JWT token with `userId` and `email`
4. Sets HTTP-only cookie named `auth-token`
5. Redirects to home page

#### **Signup Flow** (`src/app/actions/user.ts`)
1. User submits registration form
2. Server creates new user in database
3. Generates JWT token for the new user
4. Sets HTTP-only cookie named `auth-token`
5. Redirects to home page (auto-login)

#### **Session Check** (`src/app/api/auth/me/route.ts`)
1. Client requests `/api/auth/me`
2. Server reads `auth-token` cookie
3. Verifies JWT token
4. Returns user data if valid, null if invalid

#### **Logout** (`src/app/api/auth/logout/route.ts`)
1. Client sends POST to `/api/auth/logout`
2. Server deletes `auth-token` cookie
3. Returns success response

### 3. Security Features

✅ **HTTP-only cookies**: Prevents XSS attacks (JavaScript cannot access the token)
✅ **Secure flag**: Enabled in production (HTTPS only)
✅ **SameSite protection**: Set to "lax" to prevent CSRF attacks
✅ **Token expiration**: Tokens expire after 7 days
✅ **Password hashing**: Uses bcrypt with 12 salt rounds

### 4. Cookie Configuration

```typescript
{
  httpOnly: true,                              // Cannot be accessed via JavaScript
  secure: process.env.NODE_ENV === "production", // HTTPS only in production
  sameSite: "lax",                             // CSRF protection
  maxAge: 60 * 60 * 24 * 7,                   // 7 days in seconds
  path: "/",                                   // Available site-wide
}
```

### 5. Environment Variables

Add to `.env`:
```bash
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production-use-a-long-random-string"
```

⚠️ **IMPORTANT**: Change this to a secure random string in production!

### 6. Frontend Integration

The `AuthContext` (`src/contexts/AuthContext.tsx`) automatically:
- Checks authentication status on app load
- Fetches user data from `/api/auth/me`
- Provides `user`, `isLoggedIn`, and `logout` to all components

## Usage Examples

### Protected Routes
```typescript
"use client"
import { useAuth } from "@/contexts/AuthContext"
import { redirect } from "next/navigation"

export default function ProtectedPage() {
  const { isLoggedIn, user } = useAuth()
  
  if (!isLoggedIn) {
    redirect("/auth/login")
  }
  
  return <div>Welcome, {user?.firstname}!</div>
}
```

### Server-Side Protection
```typescript
import { cookies } from "next/headers"
import { verifyToken } from "@/lib/jwt"

export async function GET() {
  const token = (await cookies()).get("auth-token")?.value
  const payload = verifyToken(token || "")
  
  if (!payload) {
    return new Response("Unauthorized", { status: 401 })
  }
  
  // User is authenticated
  // ...
}
```

## Token Payload Structure

```typescript
{
  userId: string,  // User's unique ID from database
  email: string,   // User's email address
  iat: number,     // Issued at (timestamp)
  exp: number      // Expiration (timestamp)
}
```

## Best Practices

1. **Never expose JWT_SECRET**: Keep it in `.env` and never commit to git
2. **Use HTTPS in production**: Ensures secure cookie transmission
3. **Rotate secrets periodically**: Change JWT_SECRET regularly in production
4. **Monitor token expiration**: Implement refresh token logic if needed
5. **Validate on every request**: Always verify tokens before granting access

## Future Enhancements

- [ ] Implement refresh tokens for extended sessions
- [ ] Add token blacklist for immediate logout
- [ ] Implement role-based access control (RBAC)
- [ ] Add rate limiting to prevent brute force attacks
- [ ] Implement 2FA (Two-Factor Authentication)
