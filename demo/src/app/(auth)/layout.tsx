import { Brand } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:44px_44px]" />

        <div className="relative">
          <Brand inverted />
        </div>

        <div className="relative mt-auto max-w-lg pb-10">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">
            Guided acceptance demo
          </p>
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight">
            Ship the flow.
            <br />
            Then prove it.
          </h1>
          <p className="mt-5 text-sm leading-6 text-slate-300">
            Orbit is a deliberately ordinary client-ops app. An external runner injects
            walkthroughs into these pages, performs each step, and hands you the final verdict.
          </p>
          <ul className="mt-7 space-y-3 text-sm text-slate-300">
            {[
              "Real DOM events and actionability checks",
              "Seed, navigate, fill, click, and assert",
              "Human judgment where pixels matter",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3" aria-hidden>
                    <path d="M5 12.5l4 4 10-11" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
          <p className="font-semibold text-white">Seeded demo account</p>
          <p className="mt-1 font-mono text-[11px] text-indigo-200">
            qa-user@example.test · demo1234
          </p>
        </div>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
