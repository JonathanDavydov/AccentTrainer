import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { Profile } from "@/components/Profile";
import { Sky } from "@/components/Sky";

export const metadata: Metadata = { title: "Profile · AccentTrainer" };

export default function ProfilePage() {
  return (
    <>
      <Sky />
      <AppHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-8 pb-40">
        <Profile />
      </main>
    </>
  );
}
