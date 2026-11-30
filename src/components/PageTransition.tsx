'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [showContent, setShowContent] = useState(true);

  useEffect(() => {
    if (!pathname) return;

    // Start transition
    setShowContent(false);
    setIsTransitioning(true);

    // Small delay to allow exit animation
    const timer = setTimeout(() => {
      setShowContent(true);
      setIsTransitioning(false);
    }, 150);

    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <div className="relative">
      {/* Page exit/enter overlay */}
      <div
        className={`fixed inset-0 z-50 bg-background transform transition-transform duration-normal ease-out pointer-events-none ${
          isTransitioning && !showContent ? 'scale-y-100 origin-top' : 'scale-y-0 origin-top'
        } ${showContent ? 'scale-y-0 origin-bottom' : 'scale-y-100 origin-top'}`}
        aria-hidden="true"
      />

      {/*
        Content with fade-in animation.
        Do NOT add a transform here (translate-*, scale-*, etc.). A transform on this wrapper
        makes every `fixed` element inside it (the sidebar, the mobile tab bar) position
        itself against the whole page instead of the screen, so they scroll away.
      */}
      <div
        className={`transition-opacity duration-normal ease-out ${
          showContent ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

// Alternative: View transition API wrapper for smoother transitions
export function ViewTransitionWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (!pathname) return;

    // Check for View Transition API support with type assertion
    if (!('startViewTransition' in document)) {
      setKey((k) => k + 1);
      return;
    }

    // Use View Transition API for browsers that support it
    const transition = (document as unknown as { startViewTransition: (callback: () => void) => { ready: Promise<void> } }).startViewTransition(() => {
      setKey((k) => k + 1);
    });

    transition.ready.then(() => {
      // Transition is ready
    });
  }, [pathname]);

  return <div key={key}>{children}</div>;
}