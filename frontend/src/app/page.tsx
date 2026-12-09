import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { LandingPage } from "@/components/LandingPage";
import { APP_CONFIG } from "@/lib/api";

export default async function HomePage() {
  if (APP_CONFIG.clerkConfigured) {
    const { userId } = await auth();
    if (userId) {
      redirect("/dashboard");
    }
  }

  return <LandingPage />;
}
