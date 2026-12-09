import type { LandingBody } from "@/lib/content";
import { LeadForm } from "./lead-form";

/** Darstellung einer Landingpage-Version. Wird in Vorschau und oeffentlicher Seite identisch genutzt. */
export function LandingView({ body, company, slug, code, preview }: { body: LandingBody; company: string; slug?: string; code?: string; preview?: boolean }) {
  const accent = body.accent_color ?? "#096B58";
  return (
    <div className="min-h-full bg-white text-[#172334]">
      <header className="border-b border-[#dce3eb]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <div className="text-[17px] font-semibold" style={{ color: accent }}>{company}</div>
          <a href="#anfrage" className="rounded-lg px-3 py-2 text-[14px] font-medium text-white" style={{ background: accent }}>{body.cta}</a>
        </div>
      </header>
      <section className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-[30px] font-semibold leading-tight md:text-[36px]">{body.headline}</h1>
          {body.subheadline && <p className="mt-3 text-[18px] text-[#526277]">{body.subheadline}</p>}
          {body.intro && <p className="mt-5 text-[16px] leading-relaxed">{body.intro}</p>}
          {!!body.benefits?.length && (
            <ul className="mt-6 space-y-3">
              {body.benefits.map((b, i) => (
                <li key={i} className="flex gap-3 text-[16px]">
                  <span aria-hidden className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: accent }} />{b}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-[13px] text-[#526277]">Die Eignung Ihres Dachs wird im Beratungsgespräch geprüft. Ihre Anfrage ist unverbindlich.</p>
        </div>
        <div id="anfrage" className="rounded-[12px] border border-[#dce3eb] bg-[#f5f7fa] p-5">
          <h2 className="mb-4 text-[19px] font-semibold">{body.form_title ?? "Anfrage"}</h2>
          <LeadForm slug={slug ?? ""} code={code} cta={body.cta} accent={accent} success={body.success_text} preview={preview}
            privacyUrl={body.legal.privacy_url} />
        </div>
      </section>
      <footer className="border-t border-[#dce3eb] bg-[#f5f7fa]">
        <div className="mx-auto grid max-w-5xl gap-6 px-5 py-8 text-[13px] text-[#526277] md:grid-cols-2">
          <div id="impressum">
            <div className="mb-1 font-semibold text-[#172334]">Impressum</div>
            <div>Verantwortlich: {body.legal.responsible}</div>
            {body.legal.imprint_text && <p className="mt-1 whitespace-pre-line">{body.legal.imprint_text}</p>}
            {body.legal.imprint_url && <a className="underline" href={body.legal.imprint_url} rel="noopener">Vollständiges Impressum</a>}
          </div>
          <div id="datenschutz">
            <div className="mb-1 font-semibold text-[#172334]">Datenschutz</div>
            {body.legal.privacy_text && <p className="whitespace-pre-line">{body.legal.privacy_text}</p>}
            {body.legal.privacy_url && <a className="underline" href={body.legal.privacy_url} rel="noopener">Datenschutzerklärung</a>}
          </div>
        </div>
      </footer>
    </div>
  );
}
