"use client";

import { ClerkProvider, Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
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
      <Show when="signed-out">
        <SignInButton mode="modal" forceRedirectUrl="/dashboard">
          <button type="button" className="btn btn-secondary">
            Sign In
          </button>
        </SignInButton>
        <SignUpButton mode="modal" forceRedirectUrl="/dashboard">
          <button type="button" className="btn btn-secondary">
            Sign Up
          </button>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </div>
  );
}
