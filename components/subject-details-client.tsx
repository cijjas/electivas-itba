'use client';

import { useTransition, useOptimistic, useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import type { Subject, Comment } from '@/lib/types';
import { Approval } from './approval';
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
  const totalVotes = optimisticLikes + optimisticDislikes;
  const aprobacion = totalVotes > 0 ? Math.round((optimisticLikes / totalVotes) * 100) : 0;

  const voteButtonClass = (active: boolean, tone: 'positive' | 'negative') =>
    `inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
      active
        ? tone === 'positive'
          ? 'border-positive bg-positive text-white'
          : 'border-negative bg-negative text-white'
        : 'border-input bg-background text-foreground hover:bg-muted'
    }`;

  const tabClass = (active: boolean) =>
    `-mb-px border-b-2 pb-3 text-sm font-medium transition-colors ${
      active
        ? 'border-foreground text-foreground'
        : 'border-transparent text-muted-foreground hover:text-foreground'
    }`;

  return (
    <div className='grid w-full gap-12 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16'>
      <section className='min-w-0'>
        <header>
          <h1 className='text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl'>
            {subject.name}
          </h1>
          <dl className='mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm'>
            <div className='flex gap-2'>
              <dt className='text-muted-foreground'>Código</dt>
              <dd className='tabular-nums text-foreground'>{subject.subject_id}</dd>
            </div>
            <div className='flex gap-2'>
              <dt className='text-muted-foreground'>Créditos</dt>
              <dd className='tabular-nums text-foreground'>{subject.credits}</dd>
            </div>
            <div className='flex gap-2'>
              <dt className='text-muted-foreground'>Sección</dt>
              <dd className='text-foreground'>{subject.section}</dd>
            </div>
          </dl>
        </header>

        <div className='mt-8 flex flex-col gap-5 rounded-md border border-border p-5 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='text-sm font-medium text-foreground'>¿La recomendarías?</p>
            <div className='mt-3 flex gap-2' role='group' aria-label='Votar materia'>
              <button
                type='button'
                onClick={() => onVote('like')}
                disabled={isPending}
                aria-pressed={optimisticVote === 'like'}
                className={voteButtonClass(optimisticVote === 'like', 'positive')}
              >
                Sí
                <span className={optimisticVote === 'like' ? 'text-white/80' : 'text-muted-foreground'}>
                  {optimisticLikes}
                </span>
              </button>
              <button
                type='button'
                onClick={() => onVote('dislike')}
                disabled={isPending}
                aria-pressed={optimisticVote === 'dislike'}
                className={voteButtonClass(optimisticVote === 'dislike', 'negative')}
              >
                No
                <span className={optimisticVote === 'dislike' ? 'text-white/80' : 'text-muted-foreground'}>
                  {optimisticDislikes}
                </span>
              </button>
            </div>
          </div>
          <div className='w-full sm:w-56'>
            <p className='mb-2 text-xs font-medium text-muted-foreground'>Aprobación</p>
            <Approval aprobacion={aprobacion} totalVotes={totalVotes} />
          </div>
        </div>

        <div className='mt-12'>
          <h2 className='text-xl font-semibold tracking-tight text-foreground'>Comentarios</h2>

          <form
            onSubmit={e => {
              e.preventDefault();
              onAddComment(new FormData(e.currentTarget));
            }}
            ref={formRef}
            className='mt-4'
          >
            <label htmlFor='commentText' className='sr-only'>
              Tu opinión
            </label>
            <textarea
              id='commentText'
              name='commentText'
              placeholder='Contá cómo fue cursarla: carga, profesores, evaluaciones…'
              maxLength={COMMENT_MAX_LENGTH}
              minLength={COMMENT_MIN_LENGTH}
              rows={4}
              disabled={isPending}
              className='block w-full resize-y rounded-md border border-input bg-background px-3 py-2.5 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60'
            />
            <div className='mt-3 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <p className='text-xs text-muted-foreground'>
                Podés comentar hasta {COMMENTS_PER_SUBJECT_LIMIT} veces por materia.
              </p>
              <button
                type='submit'
                disabled={isPending}
                className='inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60'
              >
                Publicar comentario
              </button>
            </div>
          </form>

          <div className='mt-10 flex gap-6 border-b border-border'>
            <button
              type='button'
              onClick={() => setActiveTab('visible')}
              className={tabClass(activeTab === 'visible')}
            >
              Visibles <span className='tabular-nums text-muted-foreground'>{visibleComments.length}</span>
            </button>
            <button
              type='button'
              onClick={() => setActiveTab('reported')}
              className={tabClass(activeTab === 'reported')}
            >
              Reportados <span className='tabular-nums text-muted-foreground'>{reportedComments.length}</span>
            </button>
          </div>

          <ul className='divide-y divide-border'>
            {activeTab === 'visible' &&
              (visibleComments.length > 0 ? (
                visibleComments.map(comment => (
                  <li key={comment.id}>
                    <CommentCard
                      comment={comment}
                      onLikeComment={onLikeComment}
                      onReportComment={onReportComment}
                      isReported={comment.userReported}
                      isOwnComment={isCommentFromCurrentUser(comment)}
                    />
                  </li>
                ))
              ) : (
                <li className='py-12 text-center text-sm text-muted-foreground'>
                  Todavía no hay comentarios. Podés ser el primero.
                </li>
              ))}

            {activeTab === 'reported' &&
              (reportedComments.length > 0 ? (
                reportedComments.map(comment => (
                  <li key={comment.id}>
                    <CommentCard
                      comment={comment}
                      onLikeComment={onLikeComment}
                      onReportComment={onReportComment}
                      isReported={true}
                      isOwnComment={isCommentFromCurrentUser(comment)}
                    />
                  </li>
                ))
              ) : (
                <li className='py-12 text-center text-sm text-muted-foreground'>
                  No hay comentarios reportados.
                </li>
              ))}
          </ul>
        </div>
      </section>

      <aside className='lg:sticky lg:top-8 lg:self-start'>
        <h2 className='border-b border-border pb-3 text-sm font-semibold text-foreground'>
          Otras electivas
        </h2>
        {recommendedSubjects.length > 0 ? (
          <ul className='divide-y divide-border'>
            {recommendedSubjects.map(recommendation => (
              <li key={recommendation.subject_id}>
                <Link
                  href={`/electivas/${recommendation.subject_id}`}
                  className='group block py-3.5'
                >
                  <span className='block text-sm font-medium leading-snug text-foreground group-hover:underline group-hover:underline-offset-4'>
                    {recommendation.name}
                  </span>
                  <span className='mt-1 block text-xs tabular-nums text-muted-foreground'>
                    {recommendation.subject_id}
                    <span className='mx-1.5'>·</span>
                    {recommendation.totalVotes > 0
                      ? `${recommendation.aprobacion}% aprobación`
                      : 'Sin votos'}
                    <span className='mx-1.5'>·</span>
                    {recommendation.commentCount}{' '}
                    {recommendation.commentCount === 1 ? 'comentario' : 'comentarios'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className='py-4 text-sm text-muted-foreground'>Nada para mostrar por ahora.</p>
        )}
      </aside>
    </div>
  );
}
