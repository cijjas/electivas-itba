interface ApprovalProps {
  aprobacion: number;
  totalVotes: number;
  compact?: boolean;
}

/** Approval percentage with a thin proportional bar and vote count. */
export function Approval({ aprobacion, totalVotes, compact = false }: ApprovalProps) {
  if (totalVotes === 0) {
    return <span className='text-sm text-muted-foreground'>Sin votos</span>;
  }

  return (
    <div className='w-full min-w-0'>
      <div className='flex items-baseline justify-between gap-2 tabular-nums'>
        <span className='text-sm font-semibold text-foreground'>{aprobacion}%</span>
        {!compact && (
          <span className='text-xs text-muted-foreground'>
            {totalVotes} {totalVotes === 1 ? 'voto' : 'votos'}
          </span>
        )}
      </div>
      <div
        className='mt-1.5 h-1 w-full overflow-hidden rounded-full bg-negative/25'
        role='img'
        aria-label={`${aprobacion}% de aprobación sobre ${totalVotes} votos`}
      >
        <div className='h-full bg-positive' style={{ width: `${aprobacion}%` }} />
      </div>
    </div>
  );
}
