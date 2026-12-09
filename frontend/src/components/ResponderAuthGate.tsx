"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { APP_CONFIG } from "@/lib/api";

function ClerkTokenBridge({
  children,
}: {
  children: (ctx: { token: string | null; ready: boolean; signedIn: boolean }) => React.ReactNode;
}) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isLoaded || !isSignedIn) {
        if (active) setToken(null);
        return;
      }
      const jwt = await getToken();
      if (active) setToken(jwt);
    }
    load();
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, getToken]);

  return <>{children({ token, ready: isLoaded, signedIn: Boolean(isSignedIn) })}</>;
}

export function ResponderAuthGate({
  children,
}: {
  children: (token: string) => React.ReactNode;
}) {
  if (!APP_CONFIG.clerkConfigured) {
    return (
      <section className="card">
        <h1>Responder Operations</h1>
        <div className="alert alert-error" role="alert">
          Responder authentication requires Clerk keys (
          <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code>) to be
          configured in <code>frontend/.env.local</code> and <code>backend/.env</code>.
        </div>
      </section>
    );
  }

  return (
    <ClerkTokenBridge>
      {({ token, ready, signedIn }) => {
        if (!ready) {
          return <p role="status">Checking responder session...</p>;
        }
        if (!signedIn || !token) {
          return (
            <section className="card">
              <h1>Responder Operations</h1>
              <p className="alert alert-error" role="alert">
                Please sign in with an authorized Responder or Admin account to access the
                operational incident queue.
              </p>
            </section>
          );
        }
        return <>{children(token)}</>;
      }}
    </ClerkTokenBridge>
  );
}
