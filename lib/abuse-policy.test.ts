import { describe, expect, it } from 'vitest';
import {
  canAddCommentForIdentity,
  getCurrentSubjectVote,
  getIpFromHeaders,
  hasAlreadyReported,
} from './abuse-policy';

function headers(values: Record<string, string | null>) {
  return {
    get(name: string) {
      return values[name.toLowerCase()] ?? null;
    },
  };
}

describe('abuse policy', () => {
  describe('getIpFromHeaders', () => {
    it('uses the first forwarded IP', () => {
      expect(
        getIpFromHeaders(
          headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' }),
        ),
      ).toBe('203.0.113.10');
    });

    it('falls back to x-real-ip', () => {
      expect(getIpFromHeaders(headers({ 'x-real-ip': '198.51.100.7' }))).toBe(
        '198.51.100.7',
      );
    });
  });

  describe('getCurrentSubjectVote', () => {
    it('prefers fingerprint vote over cookie vote', () => {
      expect(
        getCurrentSubjectVote({
          fingerprintVote: 'dislike',
          cookieVote: 'like',
          ipVote: null,
          hasFingerprint: true,
        }),
      ).toBe('dislike');
    });

    it('uses IP vote only when no fingerprint exists', () => {
      expect(
        getCurrentSubjectVote({
          fingerprintVote: null,
          cookieVote: undefined,
          ipVote: 'like',
          hasFingerprint: false,
        }),
      ).toBe('like');

      expect(
        getCurrentSubjectVote({
          fingerprintVote: null,
          cookieVote: undefined,
          ipVote: 'like',
          hasFingerprint: true,
        }),
      ).toBeUndefined();
    });
  });

  describe('canAddCommentForIdentity', () => {
    it('blocks when the fingerprint reaches its per-subject limit', () => {
      expect(
        canAddCommentForIdentity({
          fingerprint: 'fp-a',
          fingerprintCount: 2,
          fingerprintLimit: 2,
          ip: '203.0.113.10',
          ipCount: 0,
          ipLimit: 20,
        }),
      ).toBe(false);
    });

    it('blocks by IP even when the fingerprint is new', () => {
      expect(
        canAddCommentForIdentity({
          fingerprint: 'rotated-fp',
          fingerprintCount: 0,
          fingerprintLimit: 2,
          ip: '203.0.113.10',
          ipCount: 20,
          ipLimit: 20,
        }),
      ).toBe(false);
    });

    it('allows shared-IP users below the higher IP cap', () => {
      expect(
        canAddCommentForIdentity({
          fingerprint: 'fp-a',
          fingerprintCount: 1,
          fingerprintLimit: 2,
          ip: '203.0.113.10',
          ipCount: 19,
          ipLimit: 20,
        }),
      ).toBe(true);
    });
  });

  describe('hasAlreadyReported', () => {
    it('dedupes reports by fingerprint or IP', () => {
      expect(
        hasAlreadyReported({ fingerprintReported: true, ipReported: false }),
      ).toBe(true);
      expect(
        hasAlreadyReported({ fingerprintReported: false, ipReported: true }),
      ).toBe(true);
      expect(
        hasAlreadyReported({ fingerprintReported: false, ipReported: false }),
      ).toBe(false);
    });
  });
});
