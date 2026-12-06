# Currie One Tap Guest Link Access Model

The plain `/currie-guest-guide` route continues to present the existing Guest Sign In screen. The server validates a manually entered PIN before returning any private guide content.

Hospitable can send a one-tap guest link using the `#guest=` fragment. The browser passes an opaque token to the protected guide service after load, and the service validates only its bcrypt hash stored in the private Supabase schema. Neither the PIN nor the opaque token appears in public page source or public storage. The opaque fragment remains in the address bar to keep one-tap access reliable on mobile and in private browsing. The direct-guide page retains its `noindex, nofollow, noarchive` directive.

The private token record and validation function were provisioned in Supabase on September 2, 2026. The portable client and Edge Function source support the opaque-token flow. The deployed function now authorizes valid opaque links, rejects invalid values, preserves the private fragment for reliable reloads, and opens the protected guide at Check In.
