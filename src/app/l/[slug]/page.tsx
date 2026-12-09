import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createAnonClient } from "@/lib/supabase/server";
import { LandingView } from "@/components/landing-view";
import type { LandingBody } from "@/lib/content";

export const dynamic = "force-dynamic";

async function load(slug: string, track: boolean) {
  const { data } = await createAnonClient().rpc("public_landing_page", { p_slug: slug, p_track: track });
  return data as { company: string; version: number; body: LandingBody } | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await load(slug, false);
  return { title: { absolute: page ? `${page.body.headline} – ${page.company}` : "Seite nicht gefunden" } };
}

export default async function PublicLanding({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ c?: string }> }) {
  const { slug } = await params;
  const { c } = await searchParams;
  const page = await load(slug, true);
  if (!page) notFound();
  return <LandingView body={page.body} company={page.company} slug={slug} code={c && /^[A-Za-z0-9]{6,16}$/.test(c) ? c : undefined} />;
}
