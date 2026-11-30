export const dynamic = 'force-dynamic';
import { getElectivas } from '@/lib/data';
import { getSubjectsStats } from '@/lib/kv';
import { SiteFooter, SiteHeader } from '@/components/site-chrome';
import { cookies, headers } from 'next/headers';
import { isIpBlocked, isFingerprintBlocked } from '@/lib/admin-utils';
import { redirect } from 'next/navigation';
import BlockCheckWrapper from '@/components/block-check-wrapper';
import { HomeTabs } from '@/components/home-tabs';


export default async function HomePage() {
  // FIRST: Check if user is blocked before doing ANY database operations
  const cookieStore = await cookies();
  const headersList = await headers();

  // Get IP from headers
  const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    headersList.get('x-real-ip') ??
    null;

  // Get fingerprint from cookie
  const fingerprint = cookieStore.get('fp')?.value ?? null;

  // Check if user is blocked (early exit to avoid unnecessary DB calls)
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

  // ONLY AFTER confirming user is not blocked, fetch data
  const electivas = await getElectivas();
  const statsBySubject = await getSubjectsStats(
    electivas.map(subject => subject.subject_id),
  );

  const electivasWithStats = electivas.map(subject => {
    const stats = statsBySubject.get(subject.subject_id) ?? {
      likes: 0,
      dislikes: 0,
      commentCount: 0,
      aprobacion: 0,
      totalVotes: 0,
    };

    return {
      ...subject,
      ...stats,
    };
  });

  return (
    <BlockCheckWrapper>
      <div className='min-h-screen bg-background'>
        <SiteHeader />
        <main className='mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16'>
          <section className='max-w-3xl'>
            <h1 className='text-3xl font-semibold tracking-tight text-foreground sm:text-4xl'>
              Electivas
            </h1>
            <p className='mt-3 text-lg leading-relaxed text-muted-foreground'>
              Opiná sobre las electivas para que todos elijamos mejor.
            </p>
            <div className='mt-8 rounded-md border border-border bg-muted/60 px-5 py-4 text-sm leading-relaxed text-foreground/85'>
              Esta página busca mejorar la experiencia de cursada de todos los
              que la usamos. Evitá publicar cosas que no aporten o que no sean
              opiniones constructivas sobre la materia y sus profesores.
            </div>
          </section>

          <div className='mt-12'>
            <HomeTabs subjects={electivasWithStats} />
          </div>
        </main>
        <SiteFooter />
      </div>
    </BlockCheckWrapper>
  );
}
