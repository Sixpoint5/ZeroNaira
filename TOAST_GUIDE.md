# Toast Notification System

A clean, minimal toast notification system for displaying success, error, and info messages to users.

## Features

- ✅ Three notification types: success, error, info
- ✅ Auto-dismiss after 5 seconds
- ✅ Manual dismiss with close button
- ✅ Smooth animations
- ✅ Stacks multiple toasts
- ✅ Matches app design aesthetic
- ✅ Uses dm-mono font

## Usage

### Basic Usage

```tsx
import { useToast } from '@/contexts'

function MyComponent() {
  const toast = useToast()

  const handleAction = () => {
    // Success notification
    toast.success("Product created successfully!")
    
    // Error notification
    toast.error("Failed to upload image")
    
    // Info notification
    toast.info("Please complete your profile")
  }

  return <button onClick={handleAction}>Do Something</button>
}
```

### In Server Actions

```tsx
// In your component
const toast = useToast()

const handleSubmit = async () => {
  const result = await someServerAction()
  
  if (result.success) {
    toast.success("Action completed!")
  } else {
    toast.error(result.error || "Something went wrong")
  }
}
```

### Toast Types

#### Success Toast
```tsx
toast.success("Product listed successfully!")
```
- Green background
- Check circle icon
- Use for: Successful operations, confirmations

#### Error Toast
```tsx
toast.error("Failed to upload image")
```
- Red background
- Alert circle icon
- Use for: Errors, validation failures, failed operations

#### Info Toast
```tsx
toast.info("Your session will expire in 5 minutes")
```
- Blue background
- Info icon
- Use for: General information, tips, warnings

### Generic Method

```tsx
// You can also use the generic showToast method
toast.showToast("Custom message", "success")
toast.showToast("Another message", "error")
toast.showToast("Info message", "info")
```

## Examples

### Form Validation

```tsx
const handleSubmit = async (e: FormEvent) => {
  e.preventDefault()
  
  if (!email) {
    toast.error("Email is required")
    return
  }
  
  if (!password) {
    toast.error("Password is required")
    return
  }
  
  const result = await login(email, password)
  
  if (result.success) {
    toast.success("Welcome back!")
    router.push("/dashboard")
  } else {
    toast.error(result.error)
  }
}
```

### File Upload

```tsx
const handleUpload = async (file: File) => {
  if (file.size > 5 * 1024 * 1024) {
    toast.error("File size must be less than 5MB")
    return
  }
  
  toast.info("Uploading...")
  
  const result = await uploadFile(file)
  
  if (result.success) {
    toast.success("File uploaded successfully!")
  } else {
    toast.error("Upload failed. Please try again.")
  }
}
```

### Multiple Operations

```tsx
const handleBulkDelete = async (ids: string[]) => {
  toast.info(`Deleting ${ids.length} items...`)
  
  const results = await Promise.all(
    ids.map(id => deleteItem(id))
  )
  
  const successCount = results.filter(r => r.success).length
  const failCount = results.length - successCount
  
  if (failCount === 0) {
    toast.success(`Successfully deleted ${successCount} items`)
  } else {
    toast.error(`Deleted ${successCount} items, ${failCount} failed`)
  }
}
```

## Customization

The toast system is already integrated into your app through the `AppProviders` component. No additional setup needed!

### Toast Duration

Currently set to 5 seconds. To change, edit `ToastContext.tsx`:

```tsx
// Change this line in ToastContext.tsx
setTimeout(() => {
  setToasts((prev) => prev.filter((toast) => toast.id !== id))
}, 5000) // Change 5000 to your desired duration in milliseconds
```

### Styling

Toast styles are defined in `ToastContext.tsx`. The current design uses:
- Border-left accent color
- Icon matching the toast type
- dm-mono font
- Subtle shadow
- Slide-in animation

## Best Practices

1. **Be Specific**: Use clear, actionable messages
   - ❌ "Error"
   - ✅ "Failed to upload image. File size must be less than 5MB"

2. **Use Appropriate Types**:
   - Success: Completed actions
   - Error: Failed operations, validation errors
   - Info: General information, tips

3. **Don't Overuse**: Too many toasts can be annoying
   - Combine related messages when possible
   - Use sparingly for non-critical info

4. **Timing**: Let success toasts auto-dismiss, but consider longer durations for errors

## Integration

The toast system is already integrated into your app:

1. ✅ `ToastProvider` added to `AppProviders`
2. ✅ `useToast` hook exported from `@/contexts`
3. ✅ Used in `listItem` page
4. ✅ Ready to use anywhere in your app!

Just import and use:
```tsx
import { useToast } from '@/contexts'
```
