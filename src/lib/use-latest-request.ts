"use client";

import { useCallback, useEffect, useRef } from "react";

/** A new load supersedes the previous one; unmount invalidates all outstanding loads. */
export function useLatestRequest() {
  const generation = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current += 1;
    };
  }, []);

  return useCallback(() => {
    const id = ++generation.current;
    return () => mounted.current && generation.current === id;
  }, []);
}
