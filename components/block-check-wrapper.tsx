'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

interface BlockCheckWrapperProps {
  children: React.ReactNode;
}

export default function BlockCheckWrapper({ children }: BlockCheckWrapperProps) {
  const [isChecking, setIsChecking] = useState(true);
  const [isBlocked, setIsBlocked] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const checkBlockStatus = async () => {
      try {
        // Generate fingerprint immediately
        const fp = await FingerprintJS.load();
        const { visitorId } = await fp.get();
        
        // Get client IP
        const ipResponse = await fetch('/api/ip');
        const ipData = await ipResponse.json();
        const clientIp = ipData.ip;

        // Check if blocked via public block-check API
        const response = await fetch('/api/block-check', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ip: clientIp,
            fingerprint: visitorId
          })
        });

        if (response.ok) {
          const blockData = await response.json();
          if (blockData.blocked) {
            setIsBlocked(true);
            router.push('/blocked');
            return;
          }
        }

        // Save fingerprint to cookie for future use
        document.cookie = `fp=${visitorId}; path=/; max-age=${60 * 60 * 24 * 365}`;
        
      } catch (error) {
        console.warn('Block check failed:', error);
        // Continue anyway - don't block users if check fails
      } finally {
        setIsChecking(false);
      }
    };

    checkBlockStatus();
  }, [router]);

  // Show loading while checking
  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-foreground" aria-hidden="true" />
          Cargando
        </div>
      </div>
    );
  }

  // Don't render children if blocked (though redirect should happen)
  if (isBlocked) {
    return null;
  }

  return <>{children}</>;
} 