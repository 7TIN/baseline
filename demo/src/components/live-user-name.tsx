"use client";

import { useEffect, useState } from "react";

export function LiveUserName({ name }: { name: string }) {
  const [current, setCurrent] = useState(name);

  useEffect(() => {
    setCurrent(name);
  }, [name]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string }>).detail;
      if (detail?.name) setCurrent(detail.name);
    };
    window.addEventListener("orbit:user-updated", handler);
    return () => window.removeEventListener("orbit:user-updated", handler);
  }, []);

  return (
    <p className="truncate text-sm font-medium text-slate-900" data-testid="current-user-name">
      {current}
    </p>
  );
}
