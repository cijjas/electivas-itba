'use client';

import type { Comment } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Flag, ThumbsUp, ShieldAlert } from 'lucide-react';
import { useTransition, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';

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
      <div
        className={`flex w-full ${isOwnComment ? 'justify-end' : 'justify-start'}`}
      >
        <div
          className={`w-full rounded-lg border px-4 py-4 shadow-md ring-1 ring-white/60 transition-colors sm:px-5 ${
            showReportedState
              ? 'border-red-200 bg-red-50/95 text-red-950'
              : isOwnComment
                ? 'max-w-[92%] border-emerald-200 bg-emerald-50/95 text-slate-950'
                : 'border-slate-300 bg-[#fffefa]/95 text-slate-950'
          }`}
        >
          {isOwnComment && !showReportedState && (
            <div className='mb-2 text-right text-xs font-medium text-emerald-700'>
              Tu comentario
            </div>
          )}

          <p className='whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-900'>
            {comment.text}
          </p>

          <div className='mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-slate-300 pt-3 text-xs text-muted-foreground'>
            <time
              dateTime={new Date(comment.timestamp).toISOString()}
              suppressHydrationWarning
            >
              {relativeTime}
            </time>

            <div className='ml-auto flex items-center gap-1'>
              <Button
                variant='ghost'
                size='sm'
                onClick={handleLike}
                disabled={isPending || isReported}
                aria-label='Me gusta este comentario'
                className={`h-7 px-2 text-xs transition-colors ${
                  comment.userLiked ? 'text-primary' : ''
                } ${isReported ? 'cursor-not-allowed text-muted-foreground' : ''}`}
              >
                <ThumbsUp className='mr-1 h-4 w-4' />
                {comment.likes}
              </Button>

              {!showReportedState ? (
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={() => setShowConfirm(true)}
                  disabled={isPending}
                  aria-label='Reportar comentario'
                  className='h-7 px-2 text-xs text-muted-foreground transition-colors hover:text-red-600'
                >
                  <Flag className='mr-1 h-4 w-4' />
                  Reportar
                </Button>
              ) : (
                <div className='flex items-center gap-1 text-red-500'>
                  <ShieldAlert className='h-4 w-4' />
                  <span>Reportado</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showConfirm && (
        <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar reporte</DialogTitle>
            </DialogHeader>
            <DialogFooter className="flex justify-center gap-4">
              <Button variant="ghost" onClick={() => setShowConfirm(false)}>
                Cancelar
              </Button>
              <Button variant="destructive" onClick={confirmReport}>
                Confirmar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
