import { NextRequest, NextResponse } from 'next/server';
import { isIpBlocked, isFingerprintBlocked } from '@/lib/admin-utils';

export async function POST(request: NextRequest) {
  try {
    const { fingerprint } = await request.json();
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip') ??
      null;

    // Check if either IP or fingerprint is blocked
    const [ipBlocked, fingerprintBlocked] = await Promise.all([
      ip ? isIpBlocked(ip) : Promise.resolve(false),
      fingerprint ? isFingerprintBlocked(fingerprint) : Promise.resolve(false)
    ]);

    return NextResponse.json({
      blocked: ipBlocked || fingerprintBlocked,
      ipBlocked,
      fingerprintBlocked
    });

  } catch (error) {
    console.error('Block check error:', error);
    // Return not blocked on error to avoid false positives
    return NextResponse.json({ 
      blocked: false, 
      ipBlocked: false, 
      fingerprintBlocked: false 
    });
  }
} 
