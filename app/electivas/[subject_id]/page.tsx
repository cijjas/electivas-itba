// app/electivas/[subject_id]/page.tsx
import { getElectivas } from '@/lib/data';
import {
  getCommentsReportStatus,
  getSubjectComments,
  getSubjectLikes,
  getSubjectsStats,
  hasFpVoted,
  hasIpVoted,
} from '@/lib/kv';
import SubjectDetailsClient from '@/components/subject-details-client';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cookies, headers } from 'next/headers';
import { isIpBlocked, isFingerprintBlocked } from '@/lib/admin-utils';
import { redirect } from 'next/navigation';
import BlockCheckWrapper from '@/components/block-check-wrapper';

interface SubjectPageProps {
  params: Promise<{ subject_id: string }>;
}

function pickRandomItems<T>(items: T[], count: number): T[] {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, count);
}

export default async function SubjectPage(props: SubjectPageProps) {
  const { subject_id } = await props.params;
  const subjectId = subject_id;

  // Check if user is blocked
  const cookieStore = await cookies();
  const headersList = await headers();
  
  const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 
           headersList.get('x-real-ip') ?? 
           null;
  const clientCookieIp = cookieStore.get('client_ip')?.value ?? null;
  
  const fingerprint = cookieStore.get('fp')?.value ?? null;
  
  const [ipBlocked, fingerprintBlocked] = await Promise.all([
    ip ? isIpBlocked(ip) : Promise.resolve(false),
    fingerprint ? isFingerprintBlocked(fingerprint) : Promise.resolve(false),
  ]);

  if (ipBlocked) {
    redirect('/blocked');
  }
  if (fingerprintBlocked) {
    redirect('/blocked');
  }

  const [electivas, { likes, dislikes }, allComments, fpVote, ipVote] = await Promise.all([
    getElectivas(),
    getSubjectLikes(subjectId),
    getSubjectComments(subjectId),
    fingerprint ? hasFpVoted(fingerprint, subjectId) : Promise.resolve(null),
    ip ? hasIpVoted(ip, subjectId) : Promise.resolve(null),
  ]);
  const subject = electivas.find(candidate => candidate.subject_id === subjectId);

  if (!subject) {
    return (
      <div className='container mx-auto p-4 text-center'>
        <h1 className='text-2xl font-bold mb-4'>Materia no encontrada</h1>
        <Link href='/' legacyBehavior>
          <Button
            variant='outline'
            className='bg-primary text-primary-foreground'
          >
            <ArrowLeft className='mr-2 h-4 w-4' /> Volver a Electivas
          </Button>
        </Link>
      </div>
    );
  }

  const recommendationCandidates = electivas.filter(
    candidate => candidate.subject_id !== subjectId && !candidate.isHistorical,
  );
  const sampledRecommendationCandidates = pickRandomItems(
    recommendationCandidates,
    24,
  );

  const recommendationStats = await getSubjectsStats(
    sampledRecommendationCandidates.map(candidate => candidate.subject_id),
  );
  const recommendationsWithStats = sampledRecommendationCandidates.map(candidate => ({
    ...candidate,
    ...(recommendationStats.get(candidate.subject_id) ?? {
      likes: 0,
      dislikes: 0,
      commentCount: 0,
      aprobacion: 0,
      totalVotes: 0,
    }),
  }));
  const recommendedSubjects = recommendationsWithStats
    .filter(candidate => candidate.commentCount > 0)
    .sort((a, b) => b.commentCount - a.commentCount || a.name.localeCompare(b.name))
    .slice(0, 8);
  
  const cookieVote = cookieStore.get(`voted_subject_${subjectId}`)?.value as 'like' | 'dislike' | undefined;
  const userVote = (fpVote || ipVote || cookieVote || undefined) as 'like' | 'dislike' | undefined;

  const likedComments = allComments.map(c => ({
    id: c.id,
    liked: !!cookieStore.get(`voted_comment_${c.id}`)?.value,
  }));

  const reportedComments = await getCommentsReportStatus(
    allComments.map(comment => comment.id),
    fingerprint,
    ip,
  );

  return (
    <BlockCheckWrapper>
      <div className='dotted-canvas min-h-screen'>
        <div className='container mx-auto p-4'>
        <Link href='/' legacyBehavior>
          <Button
            variant='ghost'
            className='mb-6 bg-white/75 text-muted-foreground shadow-sm backdrop-blur hover:bg-white hover:text-accent-foreground'
          >
            <ArrowLeft className='mr-2 h-4 w-4' /> Volver a Electivas
          </Button>
        </Link>
        <SubjectDetailsClient
          subject={subject}
          initialLikes={likes}
          initialDislikes={dislikes}
          initialComments={allComments}
          userVoteStatus={userVote}
          likedCommentsStatus={likedComments}
          reportedCommentsStatus={reportedComments}
          recommendedSubjects={recommendedSubjects}
          currentUserIdentity={{
            ip: clientCookieIp ?? ip,
            fingerprint,
          }}
        />
        </div>
      </div>
    </BlockCheckWrapper>
  );
}
