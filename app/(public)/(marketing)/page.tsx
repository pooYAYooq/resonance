/**
 * Resonance landing page.
 *
 * Composes the marketing home from the hero, the draft-to-published
 * showcase, the four product capabilities, and the closing call to action.
 * The landing is static apart from the authenticated redirect; the showcase
 * uses authored preview content rather than live posts.
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth-server";
import { HeroSection } from "@/app/(public)/(marketing)/_components/HeroSection";
import { ShowcaseSection } from "@/app/(public)/(marketing)/_components/ShowcaseSection";
import { CapabilitiesSection } from "@/app/(public)/(marketing)/_components/CapabilitiesSection";
import { ClosingCtaSection } from "@/app/(public)/(marketing)/_components/ClosingCtaSection";

export const metadata: Metadata = {
  title: "RESONANCE | A publishing platform for thoughtful writing",
  description:
    "A publishing platform for writing that deserves more than a timeline: a structured editor, deliberate publishing, and conversation that stays with the work.",
};

export default async function Home() {
  if (await isAuthenticated()) {
    redirect("/dashboard");
  }

  return (
    <div className="flex flex-col">
      <HeroSection />
      <ShowcaseSection />
      <CapabilitiesSection />
      <ClosingCtaSection />
    </div>
  );
}
