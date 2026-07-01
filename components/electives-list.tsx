'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
    CardFooter,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
    ThumbsUp,
    ThumbsDown,
    MessageCircle,
    Search,
    AlertTriangle,
    ArrowUpDown,
    Filter,
} from 'lucide-react';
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
                <div className='text-center py-16'>
                    <p className='text-xl text-muted-foreground'>
                        No se encontraron materias electivas que coincidan con tu búsqueda.
                    </p>
                </div>
            );
        }

        return (
            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8'>
                {filteredAndSortedSubjects.map((subject) => (
                    <Link
                        href={`/electivas/${subject.subject_id}`}
                        key={subject.subject_id}
                        passHref
                        legacyBehavior
                    >
                        <a className='block rounded-lg'>
                            <Card
                                className={`h-full flex flex-col justify-between rounded-lg overflow-hidden border border-slate-300 bg-[#fffefa]/95 shadow-md ring-1 ring-white/60 transition-all duration-200 hover:border-slate-400 hover:shadow-lg ${subject.isHistorical ? 'opacity-75 bg-slate-50/95' : ''
                                    }`}
                            >
                                <div>
                                    <CardHeader className={`${subject.isHistorical ? 'bg-slate-200/50' : 'bg-gray-100/80'} pb-4`}>
                                        <div className='flex justify-between items-start gap-2'>
                                            <CardTitle className='text-xl font-semibold tracking-tight text-gray-900 leading-snug'>
                                                {subject.name}
                                            </CardTitle>
                                            {subject.isHistorical && (
                                                <Badge variant="secondary" className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200 shrink-0">
                                                    Histórica
                                                </Badge>
                                            )}
                                        </div>
                                        <CardDescription className="mt-1">
                                            Créditos: <span className="font-medium text-foreground/80">{subject.credits}</span>
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className='pt-6'>
                                        <div className="space-y-1">
                                            <div className='text-sm text-muted-foreground flex items-baseline w-full'>
                                                <span>Sección</span>
                                                <span className="flex-1 border-b border-dotted border-gray-300 mx-2"></span>
                                                <span className="font-medium text-foreground/80">{subject.section}</span>
                                            </div>
                                            <div className='text-sm text-muted-foreground flex items-baseline w-full'>
                                                <span>Código</span>
                                                <span className="flex-1 border-b border-dotted border-gray-300 mx-2"></span>
                                                <span className="font-medium text-foreground/80">{subject.subject_id}</span>
                                            </div>
                                        </div>
                                    </CardContent>
                                </div>
                                <CardFooter className='flex flex-col gap-3 bg-gray-50/70 p-4 border-t border-slate-300'>
                                    <div className='flex items-center justify-between w-full'>
                                        <div className='flex gap-4'>
                                            <div
                                                className='flex items-center gap-1.5 min-w-[3rem]'
                                                title='Me gusta'
                                            >
                                                <ThumbsUp className='h-4 w-4 text-green-600' />
                                                <span className='font-normal text-gray-700'>{subject.likes}</span>
                                            </div>
                                            <div
                                                className='flex items-center gap-1.5 min-w-[3rem]'
                                                title='No me gusta'
                                            >
                                                <ThumbsDown className='h-4 w-4 text-red-600' />
                                                <span className='font-normal text-gray-700'>
                                                    {subject.dislikes}
                                                </span>
                                            </div>
                                            <div
                                                className='flex items-center gap-1.5 min-w-[3rem]'
                                                title='Comentarios'
                                            >
                                                <MessageCircle className='h-4 w-4 text-sky-600' />
                                                <span className='font-normal text-gray-700'>
                                                    {subject.commentCount}
                                                </span>
                                            </div>
                                        </div>

                                        <div className='text-xs font-semibold px-2 py-1  text-gray-600'>
                                            {subject.totalVotes > 0
                                                ? `${subject.aprobacion}% aprobación`
                                                : '-'}
                                        </div>
                                    </div>
                                </CardFooter>
                            </Card>
                        </a>
                    </Link>
                ))}
            </div>
        );
    }, [filteredAndSortedSubjects]);

    return (
        <div className='space-y-6'>
            <div className='flex flex-col md:flex-row gap-4'>
                <div className='relative flex-1'>
                    <Search className='absolute left-3 top-2.5 h-4 w-4 text-muted-foreground' />
                    <Input
                        placeholder='Buscar por nombre o código (ej. 81.01)...'
                        className='pl-10'
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                {hasAnyHistorical && (
                    <div className='w-full md:w-[200px]'>
                        <Select value={filterStatus} onValueChange={(val) => setFilterStatus(val as FilterOption)}>
                            <SelectTrigger>
                                <div className='flex items-center gap-2'>
                                    <Filter className='h-4 w-4' />
                                    <SelectValue placeholder='Filtrar...' />
                                </div>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value='all'>Todas</SelectItem>
                                <SelectItem value='active'>Actuales</SelectItem>
                                <SelectItem value='historical'>Históricas</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <div className='w-full md:w-[240px]'>
                    <Select value={sortBy} onValueChange={(val) => setSortBy(val as SortOption)}>
                        <SelectTrigger>
                            <div className='flex items-center gap-2'>
                                <ArrowUpDown className='h-4 w-4' />
                                <SelectValue placeholder='Ordenar por...' />
                            </div>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value='alpha'>Alfabéticamente</SelectItem>
                            <SelectItem value='likes'>Más Likes</SelectItem>
                            <SelectItem value='dislikes'>Más Dislikes</SelectItem>
                            <SelectItem value='comments'>Más Comentarios</SelectItem>
                            <SelectItem value='credits_high'>Más Créditos</SelectItem>
                            <SelectItem value='credits_low'>Menos Créditos</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {hasHistoricalInView && (
                <Alert variant='default' className='bg-yellow-50 border-yellow-200 text-yellow-900'>
                    <AlertTriangle className='h-4 w-4 text-yellow-600' />
                    <AlertTitle className='ml-2 font-medium'>Atención</AlertTitle>
                    <AlertDescription className='ml-2 text-yellow-800'>
                        Las materias marcadas como <Badge variant="outline" className="mx-1 border-yellow-600 text-yellow-800 bg-yellow-100 text-[10px] h-5 px-1">Histórica</Badge> probablemente no se dicten el próximo cuatrimestre (no figuran en la API oficial actual del CEITBA).
                    </AlertDescription>
                </Alert>
            )}

            {subjectsGrid}
        </div>
    );
}
