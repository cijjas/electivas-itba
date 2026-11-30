import Link from 'next/link';

const REPO_URL = 'https://github.com/cijjas/electivas-itba';

export function SiteHeader() {
  return (
    <header className='border-b border-border bg-background'>
      <div className='mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6'>
        <Link href='/' className='flex items-center gap-3 text-foreground'>
          <img
            src='/itba-logo.png'
            alt='ITBA'
            width={90}
            height={31}
            className='h-[22px] w-auto'
          />
          <span className='h-5 w-px bg-border' aria-hidden='true' />
          <span className='text-[15px] font-semibold tracking-tight'>
            Rating Electivas
          </span>
        </Link>
        <a
          href={REPO_URL}
          target='_blank'
          rel='noopener noreferrer'
          className='text-sm text-muted-foreground hover:text-foreground'
        >
          GitHub
        </a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className='mt-24 border-t border-border'>
      <div className='mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6'>
        <p>Proyecto independiente, sin afiliación oficial con el ITBA.</p>
        <a
          href={REPO_URL}
          target='_blank'
          rel='noopener noreferrer'
          className='text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground'
        >
          Repositorio, por si querés contribuir
        </a>
      </div>
    </footer>
  );
}
