import type { ReactNode } from "react";
import PageHeaderBanner from "@/components/layout/PageHeaderBanner";

// Building blocks for the translated legal pages (same look as the English pages).
export function H2({ id, children }: { id: string; children: ReactNode }) {
  return <h2 id={id} className="scroll-mt-32 text-xl md:text-2xl font-extrabold text-[#062626] mt-12 mb-4 first:mt-0">{children}</h2>;
}
export function H3({ children }: { children: ReactNode }) {
  return <h3 className="text-base md:text-lg font-bold text-[#062626] mt-6 mb-2">{children}</h3>;
}
export function P({ children }: { children: ReactNode }) {
  return <p className="text-[0.95rem] leading-relaxed text-[#062626]/75 mb-4">{children}</p>;
}
export function UL({ children }: { children: ReactNode }) {
  return (
    <ul style={{ listStyleType: "disc", listStylePosition: "outside", paddingLeft: "1.75rem" }}
      className="marker:text-[#006f6b] space-y-2 text-[0.95rem] leading-relaxed text-[#062626]/75 mb-4">{children}</ul>
  );
}
export function Note({ children }: { children: ReactNode }) {
  return (
    <div style={{ backgroundColor: "#fff8ec", border: "1px solid #f0ddb0", borderRadius: "10px" }} className="px-4 py-3 mb-4">
      <p className="text-[0.85rem] leading-relaxed text-[#7a5a12] font-medium">{children}</p>
    </div>
  );
}

export function LegalShell({ eyebrow, title, dates, tocTitle, sections, courtesy, children }: {
  eyebrow: string; title: string; dates: string; tocTitle: string; sections: { id: string; label: string }[]; courtesy?: string; children: ReactNode;
}) {
  return (
    <main style={{ fontFamily: "'Montserrat', sans-serif" }} className="min-h-screen bg-white">
      <PageHeaderBanner className="section-pad" imageUrl="https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=1920&q=80">
        <div style={{ maxWidth: "900px", margin: "0 auto" }}>
          <p style={{ color: "#89e3d5", fontWeight: 700, fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "0.75rem" }}>{eyebrow}</p>
          <h1 style={{ fontSize: "clamp(1.8rem, 3vw, 2.5rem)", fontWeight: 900, color: "white", fontFamily: "'Montserrat', sans-serif", marginBottom: "1rem" }}>{title}</h1>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.875rem" }}>{dates}</p>
        </div>
      </PageHeaderBanner>
      <div className="section-pad grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-12"
        style={{ maxWidth: "900px", margin: "0 auto", paddingTop: "3.5rem", paddingBottom: "3.5rem", paddingLeft: "80px", paddingRight: "80px" }}>
        <nav className="hidden lg:block">
          <div className="sticky top-32">
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#062626]/40 mb-3">{tocTitle}</p>
            <ul className="space-y-2 border-l border-[#e0eeee]">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="block pl-4 -ml-px border-l border-transparent text-[0.8rem] text-[#062626]/55 hover:text-[#006f6b] hover:border-[#006f6b] transition-colors">{s.label}</a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <article>
          {courtesy && <Note>{courtesy}</Note>}
          {children}
        </article>
      </div>
    </main>
  );
}
