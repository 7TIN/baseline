import { Brand } from "@/components/brand";
import { LogoutButton, SidebarNav } from "@/components/nav";
import { LiveUserName } from "@/components/live-user-name";
import { Avatar } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen border-r border-slate-200/80 bg-white/70 backdrop-blur lg:flex lg:flex-col">
        <div className="px-5 py-5">
          <Brand />
        </div>
        <div className="px-3">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Workspace
          </p>
          <SidebarNav />
        </div>
        <div className="mt-auto border-t border-slate-200/80 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <LiveUserName name={user.name} />
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="mt-3">
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur lg:hidden">
          <Brand compact />
          <LogoutButton compact />
        </header>
        <div className="border-b border-slate-200/80 bg-white/70 px-3 lg:hidden">
          <SidebarNav orientation="horizontal" />
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
