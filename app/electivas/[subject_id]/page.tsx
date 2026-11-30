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
import { SiteFooter, SiteHeader } from '@/components/site-chrome';
import Link from 'next/link';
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
      <div className='min-h-screen bg-background'>
        <SiteHeader />
        <main className='mx-auto max-w-6xl px-4 py-16 sm:px-6'>
          <h1 className='text-2xl font-semibold tracking-tight'>Materia no encontrada</h1>
          <p className='mt-2 text-muted-foreground'>
            No hay ninguna electiva con el código {subjectId}.
          </p>
          <Link
            href='/'
            className='mt-6 inline-block text-sm font-medium text-primary underline underline-offset-4'
          >
            Volver al listado de electivas
          </Link>
        </main>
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
      <div className='min-h-screen bg-background'>
        <SiteHeader />
        <main className='mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10'>
          <nav className='mb-8 text-sm text-muted-foreground' aria-label='Ruta'>
            <Link href='/' className='hover:text-foreground hover:underline hover:underline-offset-4'>
              Electivas
            </Link>
            <span className='mx-2'>/</span>
            <span className='tabular-nums text-foreground'>{subject.subject_id}</span>
          </nav>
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
        </main>
        <SiteFooter />
      </div>
    </BlockCheckWrapper>
  );
}
