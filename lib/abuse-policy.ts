type HeaderReader = {
  get(name: string): string | null;
};

export function getIpFromHeaders(headers: HeaderReader): string | null {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    null
  );
}

export function getCurrentSubjectVote({
  fingerprintVote,
  cookieVote,
  ipVote,
  hasFingerprint,
}: {
  fingerprintVote: string | null;
  cookieVote: 'like' | 'dislike' | undefined;
  ipVote: string | null;
  hasFingerprint: boolean;
}): 'like' | 'dislike' | undefined {
  const vote = fingerprintVote || cookieVote || (!hasFingerprint ? ipVote : null);
  return vote === 'like' || vote === 'dislike' ? vote : undefined;
}

export function canAddCommentForIdentity({
  fingerprint,
  fingerprintCount,
  fingerprintLimit,
  ip,
  ipCount,
  ipLimit,
}: {
  fingerprint: string | null;
  fingerprintCount: number;
  fingerprintLimit: number;
  ip: string | null;
  ipCount: number;
  ipLimit: number;
}): boolean {
  if (fingerprint && fingerprintCount >= fingerprintLimit) {
    return false;
  }

  return !(ip && ipCount >= ipLimit);
}

export function hasAlreadyReported({
  fingerprintReported,
  ipReported,
}: {
  fingerprintReported: boolean;
  ipReported: boolean;
}): boolean {
  return fingerprintReported || ipReported;
}
