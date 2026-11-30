'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Approval } from './approval';
import { NativeSelect } from './native-select';
import type { Subject } from '@/lib/types';

// Extend the base Subject type with the stats we calculate in the server component
export interface SubjectWithStats extends Subject {
    likes: number;
    dislikes: number;
    commentCount: number;
    aprobacion: number;
    totalVotes: number;
}

type SortOption = 'alpha' | 'likes' | 'dislikes' | 'comments' | 'credits_high' | 'credits_low';
type FilterOption = 'all' | 'active' | 'historical';

interface ElectivesListProps {
    subjects: SubjectWithStats[];
}

export function ElectivesList({ subjects }: ElectivesListProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [sortBy, setSortBy] = useState<SortOption>('comments');
    const [filterStatus, setFilterStatus] = useState<FilterOption>('active');

    // Check if there are any historical subjects to determine if we should show the filter
    const hasAnyHistorical = useMemo(() => subjects.some(s => s.isHistorical), [subjects]);

    // Debounce search term
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 300);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    const filteredAndSortedSubjects = useMemo(() => {
        // 1. Filter by Search
        let result = subjects.filter((subject) => {
            const searchLower = debouncedSearchTerm.toLowerCase();
            return (
                subject.name.toLowerCase().includes(searchLower) ||
                subject.subject_id.includes(searchLower)
            );
        });

        // 2. Filter by Status
        if (filterStatus === 'active') {
            result = result.filter(s => !s.isHistorical);
        } else if (filterStatus === 'historical') {
            result = result.filter(s => s.isHistorical);
        }

        // 3. Sort
        result.sort((a, b) => {
            switch (sortBy) {
                case 'alpha':
                    return a.name.localeCompare(b.name);
                case 'likes':
                    return b.likes - a.likes;
                case 'dislikes':
                    return b.dislikes - a.dislikes;
                case 'comments':
                    return b.commentCount - a.commentCount || a.name.localeCompare(b.name);
                case 'credits_high':
                    return b.credits - a.credits;
                case 'credits_low':
                    return a.credits - b.credits;
                default:
                    return 0;
            }
        });

        return result;
    }, [subjects, debouncedSearchTerm, sortBy, filterStatus]);

    const hasHistoricalInView = filteredAndSortedSubjects.some((s) => s.isHistorical);

    // OPTIMIZATION: Memoize the grid to prevent re-rendering all cards on every keystroke.
    // The Input updates state immediately, but we don't want to regenerate the heavy VDOM for 100+ cards
    // until the debounce actually triggers a list change.
    const subjectsGrid = useMemo(() => {
        if (filteredAndSortedSubjects.length === 0) {
            return (
                <p className='border-t border-border py-16 text-center text-muted-foreground'>
                    No se encontraron electivas que coincidan con tu búsqueda.
                </p>
            );
        }

        return (
            <div>
                <div className='hidden grid-cols-[minmax(0,1fr)_88px_180px_110px] gap-8 border-b border-border pb-2 text-xs font-medium text-muted-foreground md:grid'>
                    <span>Materia</span>
                    <span className='text-right'>Créditos</span>
                    <span>Aprobación</span>
                    <span className='text-right'>Comentarios</span>
                </div>
                <ul className='divide-y divide-border border-b border-border md:border-b'>
                    {filteredAndSortedSubjects.map((subject) => (
                        <li key={subject.subject_id}>
                            <Link
                                href={`/electivas/${subject.subject_id}`}
                                className={`group grid grid-cols-1 gap-3 py-4 transition-colors hover:bg-muted/50 md:grid-cols-[minmax(0,1fr)_88px_180px_110px] md:items-center md:gap-8 md:px-0 ${subject.isHistorical ? 'text-muted-foreground' : ''}`}
                            >
                                <div className='min-w-0'>
                                    <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
                                        <span className={`font-medium leading-snug group-hover:underline group-hover:underline-offset-4 ${subject.isHistorical ? 'text-foreground/70' : 'text-foreground'}`}>
                                            {subject.name}
                                        </span>
                                        {subject.isHistorical && (
                                            <span className='rounded border border-border px-1.5 py-px text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                                                Histórica
                                            </span>
                                        )}
                                    </div>
                                    <div className='mt-1 text-sm tabular-nums text-muted-foreground'>
                                        {subject.subject_id}
                                        <span className='md:hidden'>
                                            <span className='mx-1.5'>·</span>
                                            {subject.credits} créditos
                                            <span className='mx-1.5'>·</span>
                                            {subject.commentCount} {subject.commentCount === 1 ? 'comentario' : 'comentarios'}
                                        </span>
                                    </div>
                                </div>
                                <div className='hidden text-right text-sm tabular-nums text-foreground md:block'>
                                    {subject.credits}
                                </div>
                                <div className='max-w-[220px] md:max-w-none'>
                                    <Approval aprobacion={subject.aprobacion} totalVotes={subject.totalVotes} />
                                </div>
                                <div className='hidden text-right text-sm tabular-nums text-foreground md:block'>
                                    {subject.commentCount}
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }, [filteredAndSortedSubjects]);

    return (
        <div className='space-y-8'>
            <div className='flex flex-col gap-4 md:flex-row md:items-end'>
                <label className='flex flex-1 flex-col gap-1.5' htmlFor='search'>
                    <span className='text-xs font-medium text-muted-foreground'>Buscar</span>
                    <input
                        id='search'
                        type='search'
                        placeholder='Nombre o código, por ejemplo 81.01'
                        className='h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30'
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </label>
                {hasAnyHistorical && (
                    <NativeSelect
                        id='filter'
                        label='Mostrar'
                        className='w-full md:w-[180px]'
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value as FilterOption)}
                    >
                        <option value='active'>Actuales</option>
                        <option value='historical'>Históricas</option>
                        <option value='all'>Todas</option>
                    </NativeSelect>
                )}
                <NativeSelect
                    id='sort'
                    label='Ordenar por'
                    className='w-full md:w-[220px]'
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                    <option value='comments'>Más comentarios</option>
                    <option value='likes'>Más votos a favor</option>
                    <option value='dislikes'>Más votos en contra</option>
                    <option value='alpha'>Alfabético</option>
                    <option value='credits_high'>Más créditos</option>
                    <option value='credits_low'>Menos créditos</option>
                </NativeSelect>
            </div>

            {hasHistoricalInView && (
                <p className='rounded-md border border-border bg-muted/60 px-4 py-3 text-sm leading-relaxed text-foreground/85'>
                    Las materias marcadas como históricas probablemente no se
                    dicten el próximo cuatrimestre: no figuran en la API actual
                    del CEITBA.
                </p>
            )}

            <div>
                <p className='mb-3 text-sm tabular-nums text-muted-foreground'>
                    {filteredAndSortedSubjects.length}{' '}
                    {filteredAndSortedSubjects.length === 1 ? 'electiva' : 'electivas'}
                </p>
                {subjectsGrid}
            </div>
        </div>
    );
}
