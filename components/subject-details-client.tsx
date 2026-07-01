'use client';

import { useTransition, useOptimistic, useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import type { Subject, Comment } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ThumbsUp, ThumbsDown, Send, ShieldAlert, MessageCircle } from 'lucide-react';
import {
  handleVote,
  handleAddComment,
  handleLikeComment,
  reportComment,
} from '@/app/actions';
import CommentCard from './comment-card';
import { toast } from 'sonner';
import { COMMENT_MAX_LENGTH, COMMENT_MIN_LENGTH, COMMENTS_PER_SUBJECT_LIMIT } from '@/lib/constants';
import { useFingerprint } from '@/hooks/useFingerprint';
import { ensureClientIp, getClientIp } from '@/lib/client-utils';

/** Discriminated‐union for the optimistic reducer */
type OptimisticAction =
  | {
      action: 'add';
      payload: Comment & { userLiked: boolean; userReported: boolean };
    }
  | {
      action: 'like';
      payload: {
        commentId: string;
        newLikeCount: number;
        newUserLiked: boolean;
      };
    }
  | {
      action: 'hide';
      payload: { commentId: string };
    }
  | {
      action: 'report';
      payload: { commentId: string };
    };

// ---------------------------------------------
// Types
// ---------------------------------------------
type VoteStatus = 'like' | 'dislike' | undefined;
interface LikedCommentStatus {
  id: string;
  liked: boolean;
}

interface ReportedCommentStatus {
  id: string;
  reported: boolean;
}

interface RecommendedSubject {
  subject_id: string;
  name: string;
  credits: number;
  section: string;
  likes: number;
  dislikes: number;
  commentCount: number;
  aprobacion: number;
  totalVotes: number;
}

interface SubjectDetailsClientProps {
  subject: Subject;
  initialLikes: number;
  initialDislikes: number;
  initialComments: Comment[];
  userVoteStatus: VoteStatus;
  likedCommentsStatus: LikedCommentStatus[];
  reportedCommentsStatus: ReportedCommentStatus[];
  recommendedSubjects: RecommendedSubject[];
  currentUserIdentity: {
    ip: string | null;
    fingerprint: string | null;
  };
}

// ---------------------------------------------
// Component
// ---------------------------------------------
export default function SubjectDetailsClient({
  subject,
  initialLikes,
  initialDislikes,
  initialComments,
  userVoteStatus,
  likedCommentsStatus,
  reportedCommentsStatus,
  recommendedSubjects,
  currentUserIdentity,
}: SubjectDetailsClientProps) {
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const [activeTab, setActiveTab] = useState<'visible' | 'reported'>('visible');
  
  // IP and Fingerprint tracking
  const fp = useFingerprint();
  const [currentIp, setCurrentIp] = useState<string | null>(currentUserIdentity.ip);
  const currentFingerprint = fp ?? currentUserIdentity.fingerprint;
  
  useEffect(() => {
    let isMounted = true;

    ensureClientIp().then(ip => {
      if (isMounted && ip) {
        setCurrentIp(ip);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // -------------------------------------------
  // Optimistic State
  // -------------------------------------------
  const [optimisticLikes, setOptimisticLikes] = useOptimistic(initialLikes);
  const [optimisticDislikes, setOptimisticDislikes] =
    useOptimistic(initialDislikes);
  const [optimisticVote, setOptimisticVote] = useOptimistic(userVoteStatus);
  const [optimisticComments, setOptimisticComments] = useOptimistic(
    initialComments.map(c => ({
      ...c,
      userLiked: likedCommentsStatus.find(lc => lc.id === c.id)?.liked || false,
      userReported: reportedCommentsStatus.find(rc => rc.id === c.id)?.reported || false,
    })),
    (state, { action, payload }: OptimisticAction) => {
      switch (action) {
        case 'add':
          return [...state, payload];
        case 'like':
          return state.map(c =>
            c.id === payload.commentId
              ? {
                  ...c,
                  likes: payload.newLikeCount,
                  userLiked: payload.newUserLiked,
                }
              : c,
          );
        case 'hide':
          return state.map(c =>
            c.id === payload.commentId ? { ...c, hidden: true } : c,
          );
        case 'report':
          return state.map(c =>
            c.id === payload.commentId ? { ...c, userReported: true } : c,
          );
        default:
          return state;
      }
    },
  );

  // Filter comments based on the active tab
  const visibleComments = optimisticComments
    .filter(c => !c.hidden)
    .sort((a, b) => b.timestamp - a.timestamp);

  const reportedComments = optimisticComments
    .filter(c => c.hidden)
    .sort((a, b) => b.timestamp - a.timestamp);

  const isCommentFromCurrentUser = (comment: Comment) => {
    if (comment.fingerprint && currentFingerprint) {
      return comment.fingerprint === currentFingerprint;
    }

    if (comment.ip && currentIp && (!comment.fingerprint || !currentFingerprint)) {
      return comment.ip === currentIp;
    }

    return false;
  };

  // -------------------------------------------
  // Handlers
  // -------------------------------------------

  const onReportComment = async (commentId: string) => {
    startTransition(async () => {
      // Optimistically mark as reported
      setOptimisticComments({ action: 'report', payload: { commentId } });
      
      const ip = getClientIp() ?? currentIp;
      const result = await reportComment(subject.subject_id, commentId, {
        ip,
        fp: currentFingerprint,
      });
      
      if (result.success) {
        toast.success(result.message);
        // If the comment was hidden, update it optimistically
        if (result.hidden) {
          setOptimisticComments({ action: 'hide', payload: { commentId } });
        }
      } else {
        toast.error(result.message);
        // Revert the optimistic report status on failure
        setOptimisticComments({ action: 'report', payload: { commentId } }); // This will toggle it back
      }
    });
  };

  const onVote = (voteType: 'like' | 'dislike') => {
    startTransition(async () => {
      const previousVote = optimisticVote;

      if (previousVote === voteType) {
        setOptimisticVote(undefined);
        if (previousVote === 'like')
          setOptimisticLikes(p => Math.max(0, p - 1));
        else setOptimisticDislikes(p => Math.max(0, p - 1));
      } else {
        setOptimisticVote(voteType);
        if (voteType === 'like') {
          setOptimisticLikes(p => p + 1);
          if (previousVote === 'dislike')
            setOptimisticDislikes(p => Math.max(0, p - 1));
        } else {
          setOptimisticDislikes(p => p + 1);
          if (previousVote === 'like')
            setOptimisticLikes(p => Math.max(0, p - 1));
        }
      }
      
      const ip = getClientIp() ?? currentIp;
      const result = await handleVote(subject.subject_id, voteType, {
        ip,
        fp: currentFingerprint,
      });
      
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
        // Revert optimistic update on failure
        setOptimisticVote(previousVote);
        if (previousVote === voteType) {
          // User was undoing, so we need to restore the count
          if (voteType === 'like') setOptimisticLikes(p => p + 1);
          else setOptimisticDislikes(p => p + 1);
        } else if (previousVote) {
          // User was switching, revert both changes
          if (voteType === 'like') {
            setOptimisticLikes(p => p - 1);
            setOptimisticDislikes(p => p + 1);
          } else {
            setOptimisticDislikes(p => p - 1);
            setOptimisticLikes(p => p + 1);
          }
        } else {
          // User was voting for first time, revert the increment
          if (voteType === 'like') setOptimisticLikes(p => p - 1);
          else setOptimisticDislikes(p => p - 1);
        }
      }
    });
  };

  const onAddComment = async (formData: FormData) => {
    const commentText = (formData.get('commentText') as string)?.trim();
    if (!commentText) return toast.error('El comentario no puede estar vacío.');

    startTransition(async () => {
      const ip = getClientIp() ?? currentIp;
      const fingerprint = currentFingerprint;
      const newCommentOptimistic: Comment & { userLiked: boolean; userReported: boolean } = {
        id: `optimistic_${Date.now()}`,
        subjectId: subject.subject_id,
        text: commentText,
        timestamp: Date.now(),
        likes: 0,
        userLiked: false,
        userReported: false,
        hidden: false,
        ...(ip ? { ip } : {}),
        ...(fingerprint ? { fingerprint } : {}),
      };

      formRef.current?.reset();
      setOptimisticComments({ action: 'add', payload: newCommentOptimistic });

      const result = await handleAddComment(subject.subject_id, formData, {
        ip,
        fp: fingerprint,
      });
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.error);
        // Revert optimistic update on failure - we'll need to reload the page or implement a proper revert action
        // For now, we'll let the user know and they can refresh if needed
        // Restore the form content
        if (formRef.current) {
          const textarea = formRef.current.querySelector('textarea[name="commentText"]') as HTMLTextAreaElement;
          if (textarea) textarea.value = commentText;
        }
      }
    });
  };

  const onLikeComment = async (commentId: string) => {
    startTransition(async () => {
      const comment = optimisticComments.find(c => c.id === commentId);
      if (!comment) return;

      const newUserLiked = !comment.userLiked;
      const newLikeCount = newUserLiked ? comment.likes + 1 : comment.likes - 1;

      setOptimisticComments({
        action: 'like',
        payload: { commentId, newLikeCount, newUserLiked },
      });

      await handleLikeComment(subject.subject_id, commentId);
    });
  };

  // -------------------------------------------
  // Render
  // -------------------------------------------
  return (
    <div className='mx-auto grid w-full max-w-7xl gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]'>
      <section className='min-w-0 space-y-4'>
        <Card className='sticky top-4 z-20 overflow-hidden rounded-lg border border-slate-300 bg-white/95 shadow-md backdrop-blur'>
          <CardHeader className='bg-white/90 pb-0'>
            <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
              <div>
                <CardTitle className='text-2xl font-semibold tracking-tight'>
                  {subject.name}
                </CardTitle>
                <CardDescription>
                  Código: {subject.subject_id} • Créditos: {subject.credits}
                </CardDescription>
              </div>

              <div
                className='flex shrink-0 items-center overflow-hidden rounded-full border border-slate-300 bg-white shadow-sm'
                aria-label='Votar materia'
              >
                <span className='min-w-9 px-3 text-right text-sm font-medium text-slate-700'>
                  {optimisticLikes}
                </span>
                <button
                  type='button'
                  onClick={() => onVote('like')}
                  disabled={isPending}
                  aria-label='Me gusta'
                  aria-pressed={optimisticVote === 'like'}
                  className={`flex h-9 w-9 items-center justify-center transition-colors hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-60 ${
                    optimisticVote === 'like'
                      ? 'text-green-600'
                      : 'text-muted-foreground'
                  }`}
                >
                  <ThumbsUp
                    className='h-4 w-4'
                    fill={optimisticVote === 'like' ? 'currentColor' : 'none'}
                  />
                </button>
                <div className='h-5 w-px bg-border' />
                <button
                  type='button'
                  onClick={() => onVote('dislike')}
                  disabled={isPending}
                  aria-label='No me gusta'
                  aria-pressed={optimisticVote === 'dislike'}
                  className={`flex h-9 w-9 items-center justify-center transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 ${
                    optimisticVote === 'dislike'
                      ? 'text-red-600'
                      : 'text-muted-foreground'
                  }`}
                >
                  <ThumbsDown
                    className='h-4 w-4'
                    fill={optimisticVote === 'dislike' ? 'currentColor' : 'none'}
                  />
                </button>
                <span className='min-w-9 px-3 text-sm font-medium text-slate-700'>
                  {optimisticDislikes}
                </span>
              </div>
            </div>

            <div className='mt-4 flex border-t border-slate-300'>
              <Button
                variant='ghost'
                onClick={() => setActiveTab('visible')}
                className={`rounded-none px-4 pb-2 ${
                  activeTab === 'visible'
                    ? 'border-b-2 border-primary text-primary'
                    : 'text-muted-foreground'
                }`}
              >
                Comentarios ({visibleComments.length})
              </Button>
              <Button
                variant='ghost'
                onClick={() => setActiveTab('reported')}
                className={`flex items-center gap-2 rounded-none px-4 pb-2 ${
                  activeTab === 'reported'
                    ? 'border-b-2 border-destructive text-destructive'
                    : 'text-muted-foreground'
                }`}
              >
                <ShieldAlert className='h-4 w-4' />
                Reportados ({reportedComments.length})
              </Button>
            </div>
          </CardHeader>
        </Card>

        <Card className='rounded-lg border border-slate-300 bg-white/95 shadow-sm backdrop-blur'>
          <CardContent className='p-4 sm:p-5'>
          <form
            onSubmit={e => {
              e.preventDefault();
              onAddComment(new FormData(e.currentTarget));
            }}
            ref={formRef}
            className='space-y-2'
          >
            <Textarea
              name='commentText'
              placeholder='Dejá tu opinión sobre la materia...'
              maxLength={COMMENT_MAX_LENGTH}
              minLength={COMMENT_MIN_LENGTH}
              rows={3}
              disabled={isPending}
              className='focus-visible:ring-1 focus-visible:ring-ring'
            />
            <div className='flex justify-between items-center'>
              <p className='text-xs text-muted-foreground'>
                Solo podés comentar {COMMENTS_PER_SUBJECT_LIMIT} veces por materia
              </p>
              <Button type='submit' disabled={isPending} className='gap-1'>
                <Send className='h-4 w-4' /> Enviar
              </Button>
            </div>
          </form>
          </CardContent>
        </Card>

        <div>
            <div className='space-y-4 pb-8'>
              {activeTab === 'visible' &&
                (visibleComments.length > 0 ? (
                  visibleComments.map(comment => (
                    <CommentCard
                      key={comment.id}
                      comment={comment}
                      onLikeComment={onLikeComment}
                      onReportComment={onReportComment}
                      isReported={comment.userReported}
                      isOwnComment={isCommentFromCurrentUser(comment)}
                    />
                  ))
                ) : (
                  <p className='text-center text-sm text-muted-foreground py-8'>
                    Aún no hay comentarios. ¡Sé el primero en comentar!
                  </p>
                ))}

              {activeTab === 'reported' &&
                (reportedComments.length > 0 ? (
                  reportedComments.map(comment => (
                    <CommentCard
                      key={comment.id}
                      comment={comment}
                      onLikeComment={onLikeComment}
                      onReportComment={onReportComment}
                      isReported={true}
                      isOwnComment={isCommentFromCurrentUser(comment)}
                    />
                  ))
                ) : (
                  <p className='text-center text-sm text-muted-foreground py-8'>
                    No hay comentarios reportados.
                  </p>
                ))}
            </div>
        </div>
      </section>

      <aside className='space-y-3 lg:sticky lg:top-4 lg:self-start'>
        <div className='rounded-lg border border-slate-300 bg-white/90 px-4 py-3 shadow-sm backdrop-blur'>
          <h2 className='text-sm font-semibold text-slate-900'>
            Otras electivas
          </h2>
        </div>

        <div className='space-y-3'>
          {recommendedSubjects.map(recommendation => (
            <Link
              key={recommendation.subject_id}
              href={`/electivas/${recommendation.subject_id}`}
              className='block rounded-lg'
            >
              <Card className='overflow-hidden rounded-lg border border-slate-300 bg-[#fffefa]/95 shadow-md ring-1 ring-white/60 transition-all duration-200 hover:border-slate-400 hover:shadow-lg'>
                <CardHeader className='bg-gray-100/80 pb-4'>
                  <CardTitle className='text-base font-semibold leading-snug tracking-tight text-gray-900'>
                    {recommendation.name}
                  </CardTitle>
                  <CardDescription className='mt-1'>
                    Créditos:{' '}
                    <span className='font-medium text-foreground/80'>
                      {recommendation.credits}
                    </span>
                  </CardDescription>
                </CardHeader>
                <CardContent className='pt-4'>
                  <div className='space-y-1'>
                    <div className='flex w-full items-baseline text-xs text-muted-foreground'>
                      <span>Sección</span>
                      <span className='mx-2 flex-1 border-b border-dotted border-gray-300' />
                      <span className='font-medium text-foreground/80'>
                        {recommendation.section}
                      </span>
                    </div>
                    <div className='flex w-full items-baseline text-xs text-muted-foreground'>
                      <span>Código</span>
                      <span className='mx-2 flex-1 border-b border-dotted border-gray-300' />
                      <span className='font-medium text-foreground/80'>
                        {recommendation.subject_id}
                      </span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className='border-t border-slate-300 bg-gray-50/70 p-3'>
                  <div className='flex w-full items-center justify-between gap-3'>
                    <div className='flex items-center gap-3'>
                      <div className='flex items-center gap-1' title='Me gusta'>
                        <ThumbsUp className='h-3.5 w-3.5 text-green-600' />
                        <span className='text-xs text-gray-700'>
                          {recommendation.likes}
                        </span>
                      </div>
                      <div className='flex items-center gap-1' title='No me gusta'>
                        <ThumbsDown className='h-3.5 w-3.5 text-red-600' />
                        <span className='text-xs text-gray-700'>
                          {recommendation.dislikes}
                        </span>
                      </div>
                      <div className='flex items-center gap-1' title='Comentarios'>
                        <MessageCircle className='h-3.5 w-3.5 text-sky-600' />
                        <span className='text-xs text-gray-700'>
                          {recommendation.commentCount}
                        </span>
                      </div>
                    </div>
                    <div className='text-[11px] font-semibold text-gray-600'>
                      {recommendation.totalVotes > 0
                        ? `${recommendation.aprobacion}%`
                        : '-'}
                    </div>
                  </div>
                </CardFooter>
              </Card>
            </Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
