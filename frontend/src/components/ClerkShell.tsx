"use client";

import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { APP_CONFIG } from "@/lib/api";

export function ClerkShell({ children }: { children: React.ReactNode }) {
  if (!APP_CONFIG.clerkConfigured) {
    return <>{children}</>;
  }
  return <ClerkProvider>{children}</ClerkProvider>;
}

export function AuthNavControls() {
  if (!APP_CONFIG.clerkConfigured) {
    return <span className="badge">Anonymous Mode (Clerk keys pending)</span>;
  }

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
      <SignedOut>
        <SignInButton mode="modal">
          <button type="button" className="btn btn-secondary">
            Sign In
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
    </div>
  );
}
