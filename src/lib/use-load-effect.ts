"use client";

import { useEffect, useRef } from "react";

/**
 * Runs the data loader when the component mounts and whenever the loader changes. React reconnects
 * effects when a page hidden by a Suspense boundary shows again (e.g. when the detail drawer code
 * first loads); the same loader is not run again then, so the page does not re-read data or flicker
 * behind the drawer.
 */
export function useLoadEffect(load: () => void) {
  const started = useRef<() => void>(undefined);

  useEffect(() => {
    if (started.current === load) return;
    started.current = load;
    load();
  }, [load]);
}
