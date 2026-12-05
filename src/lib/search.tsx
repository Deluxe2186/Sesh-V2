'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

interface SearchContextValue {
  /** What is in the search box right now. */
  query: string;
  setQuery: (value: string) => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

/**
 * Holds the search text in React rather than the URL.
 *
 * Explore is a server component, so pushing ?q= on every keystroke meant a
 * server round-trip per letter. Keeping it here filters the list instantly
 * and leaves ?q= for shared links and the first page load.
 */
export function SearchProvider({
  children,
  initialQuery = '',
}: {
  children: React.ReactNode;
  initialQuery?: string;
}) {
  const [query, setQueryState] = useState(initialQuery);
  const setQuery = useCallback((value: string) => setQueryState(value), []);
  const value = useMemo(() => ({ query, setQuery }), [query, setQuery]);
  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): SearchContextValue {
  const context = useContext(SearchContext);
  if (!context) {
    // Outside the provider (a marketing page), searching is a no-op.
    return { query: '', setQuery: () => {} };
  }
  return context;
}
