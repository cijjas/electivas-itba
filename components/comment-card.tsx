'use client';

import type { Comment } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { useTransition, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';

interface CommentCardProps {
  comment: Comment & { userLiked?: boolean; userReported?: boolean };
  onLikeComment: (commentId: string) => Promise<void>;
  onReportComment: (id: string) => Promise<void>;
  isReported?: boolean;
  isOwnComment?: boolean;
}

const relativeTimeFormatter = new Intl.RelativeTimeFormat('es-AR', {
  numeric: 'always',
});

function getRelativeTime(timestamp: number) {
  const date = new Date(timestamp);
  const diffInSeconds = Math.round((timestamp - Date.now()) / 1000);
  const absSeconds = Math.abs(diffInSeconds);

  if (absSeconds < 60) {
    return relativeTimeFormatter.format(diffInSeconds, 'second');
  }

  const diffInMinutes = Math.round(diffInSeconds / 60);
  if (Math.abs(diffInMinutes) < 60) {
    return relativeTimeFormatter.format(diffInMinutes, 'minute');
  }

  const diffInHours = Math.round(diffInMinutes / 60);
  if (Math.abs(diffInHours) < 24) {
    return relativeTimeFormatter.format(diffInHours, 'hour');
  }

  const diffInDays = Math.round(diffInHours / 24);
  if (Math.abs(diffInDays) < 30) {
    return relativeTimeFormatter.format(diffInDays, 'day');
  }

  const diffInMonths = Math.round(diffInDays / 30);
  if (Math.abs(diffInMonths) < 12) {
    return relativeTimeFormatter.format(diffInMonths, 'month');
  }

  return date
    .toLocaleDateString('es-AR', {
      month: 'short',
      year: 'numeric',
    })
    .replace('.', '');
}

export default function CommentCard({
  comment,
  onLikeComment,
  onReportComment,
  isReported = false,
  isOwnComment = false,
}: CommentCardProps) {
  const [isPending, startTransition] = useTransition();
  const [showConfirm, setShowConfirm] = useState(false);
  const showReportedState = isReported || comment.userReported;
  const relativeTime = getRelativeTime(comment.timestamp);

  const handleLike = () => {
    startTransition(() => onLikeComment(comment.id));
  };

  const confirmReport = () => {
    setShowConfirm(false);
    startTransition(() => onReportComment(comment.id));
  };

  return (
    <>
      <article className='py-5'>
        <div className='mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground'>
          <time
            dateTime={new Date(comment.timestamp).toISOString()}
            suppressHydrationWarning
          >
            {relativeTime}
          </time>
          {isOwnComment && !showReportedState && (
            <>
              <span>·</span>
              <span className='font-medium text-primary'>Tu comentario</span>
            </>
          )}
          {showReportedState && (
            <>
              <span>·</span>
              <span className='font-medium text-negative'>Reportado</span>
            </>
          )}
        </div>

        <p
          className={`whitespace-pre-wrap break-words text-[15px] leading-7 ${
            showReportedState ? 'text-muted-foreground' : 'text-foreground'
          }`}
        >
          {comment.text}
        </p>

        <div className='mt-3 flex items-center gap-4 text-xs'>
          <button
            type='button'
            onClick={handleLike}
            disabled={isPending || isReported}
            aria-pressed={!!comment.userLiked}
            className={`rounded-sm font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              comment.userLiked ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {comment.userLiked ? 'Te resultó útil' : 'Útil'} · {comment.likes}
          </button>

          {!showReportedState && (
            <button
              type='button'
              onClick={() => setShowConfirm(true)}
              disabled={isPending}
              className='rounded-sm text-muted-foreground transition-colors hover:text-negative disabled:opacity-60'
            >
              Reportar
            </button>
          )}
        </div>
      </article>

      {showConfirm && (
        <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reportar comentario</DialogTitle>
              <DialogDescription>
                Si suficientes personas lo reportan, el comentario se oculta.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setShowConfirm(false)}>
                Cancelar
              </Button>
              <Button variant="destructive" onClick={confirmReport}>
                Reportar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
