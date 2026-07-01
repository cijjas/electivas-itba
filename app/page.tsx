export const dynamic = 'force-dynamic';
import { getElectivas } from '@/lib/data';
import { getSubjectsStats } from '@/lib/kv';
import { Github } from 'lucide-react';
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
      <div className='dotted-canvas min-h-screen'>
        <div className='container mx-auto px-4 py-12'>
          <header className='mb-12 rounded-lg border border-slate-300 bg-white/90 p-6 text-center shadow-md ring-1 ring-white/60 backdrop-blur sm:p-8'>
            <h1 className='text-5xl font-extrabold tracking-tight text-gray-800 flex items-center justify-center'>
              Rating Electivas ITBA
            </h1>
            <p className='text-lg text-muted-foreground mt-2 max-w-2xl mx-auto'>
              Opiná sobre las electivas para que todos elijamos mejor.
            </p>
            <div className='mt-6 max-w-2xl mx-auto bg-yellow-100 border border-yellow-300 text-yellow-900 text-sm rounded-md p-4 flex gap-4'>
              <div className='flex-shrink-0'>
                <svg
                  xmlns='http://www.w3.org/2000/svg'
                  className='h-7 w-7 text-yellow-600'
                  fill='none'
                  viewBox='0 0 24 24'
                  stroke='currentColor'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M12 9v2m0 4h.01M12 5a7 7 0 100 14 7 7 0 000-14z'
                  />
                </svg>
              </div>
              <div className='text-left leading-relaxed'>
                Esta página tiene la intención de mejorar la experiencia de
                cursada de todos los que la usamos. Evitá publicar cosas que no
                aporten o que no sean opiniones constructivas sobre la materia y
                sus profesores.
              </div>
            </div>
            <p className='mt-4 text-sm text-gray-500 italic'>
              Las electivas que se ven son las que están disponibles actualmente
            </p>
          </header>

          <HomeTabs subjects={electivasWithStats} />

          <footer className='mt-20 rounded-lg border border-slate-300 bg-white/80 px-4 py-6 text-center shadow-sm ring-1 ring-white/60 backdrop-blur'>
            <a
              href='https://github.com/cijjas/electivas-itba'
              target='_blank'
              rel='noopener noreferrer'
              className='inline-flex items-center text-muted-foreground hover:text-blue-600 transition-colors'
            >
              <Github className='h-5 w-5 mr-2' />
              Repo, por si querés contribuir
            </a>
          </footer>
        </div>
      </div>
    </BlockCheckWrapper>
  );
}
