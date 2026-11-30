'use client';

import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Approval } from './approval';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Label
} from 'recharts';

interface SubjectStats {
  subject_id: string;
  name: string;
  likes: number;
  dislikes: number;
  commentCount: number;
  aprobacion: number;
  totalVotes: number;
}

interface StatsDashboardProps {
  subjects: SubjectStats[];
}

export function StatsDashboard({ subjects }: StatsDashboardProps) {
  const subjectsWithMetrics = subjects;

  const globalRanking = [...subjectsWithMetrics]
    .filter(s => s.totalVotes > 0)
    .sort((a, b) => {
      if (b.aprobacion !== a.aprobacion) {
        return b.aprobacion - a.aprobacion;
      }
      return b.totalVotes - a.totalVotes;
    });

  // Filter for chart (only subjects with votes)
  const chartData = subjectsWithMetrics.filter(s => s.totalVotes > 0);

  return (
    <div className='space-y-16'>
      <section>
        <h2 className='text-xl font-semibold tracking-tight text-foreground'>
          Ranking global
        </h2>
        <p className='mt-1 text-sm text-muted-foreground'>
          Electivas con al menos un voto, ordenadas por aprobación y cantidad de votos.
        </p>

        <div className='mt-6 overflow-x-auto'>
          <Table className='min-w-[640px]'>
            <TableHeader>
              <TableRow className='border-border hover:bg-transparent'>
                <TableHead className='h-9 w-12 px-0 text-xs font-medium'>#</TableHead>
                <TableHead className='h-9 px-0 text-xs font-medium'>Electiva</TableHead>
                <TableHead className='h-9 w-[180px] text-xs font-medium'>Aprobación</TableHead>
                <TableHead className='h-9 text-right text-xs font-medium'>A favor</TableHead>
                <TableHead className='h-9 text-right text-xs font-medium'>En contra</TableHead>
                <TableHead className='h-9 pr-0 text-right text-xs font-medium'>Comentarios</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {globalRanking.map((subject, index) => (
                <TableRow key={subject.subject_id} className='border-border hover:bg-muted/50'>
                  <TableCell className='px-0 py-3 tabular-nums text-muted-foreground'>
                    {index + 1}
                  </TableCell>
                  <TableCell className='px-0 py-3'>
                    <Link
                      href={`/electivas/${subject.subject_id}`}
                      className='font-medium text-foreground hover:underline hover:underline-offset-4'
                    >
                      {subject.name}
                    </Link>
                    <div className='text-xs tabular-nums text-muted-foreground'>
                      {subject.subject_id}
                    </div>
                  </TableCell>
                  <TableCell className='py-3'>
                    <Approval
                      aprobacion={subject.aprobacion}
                      totalVotes={subject.totalVotes}
                    />
                  </TableCell>
                  <TableCell className='py-3 text-right tabular-nums'>
                    {subject.likes}
                  </TableCell>
                  <TableCell className='py-3 text-right tabular-nums'>
                    {subject.dislikes}
                  </TableCell>
                  <TableCell className='py-3 pr-0 text-right tabular-nums'>
                    {subject.commentCount}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section>
        <h2 className='text-xl font-semibold tracking-tight text-foreground'>
          Votos a favor y en contra
        </h2>
        <p className='mt-1 text-sm text-muted-foreground'>
          Cada punto es una electiva. Ejes en escala de raíz cuadrada para
          separar mejor las materias con pocos votos.
        </p>

        <div className='mt-6 h-[420px] w-full'>
          <ResponsiveContainer width='100%' height='100%'>
            <ScatterChart margin={{ top: 10, right: 10, bottom: 30, left: 10 }}>
              <CartesianGrid stroke='#e2e4e9' />
              <XAxis
                type='number'
                dataKey='dislikes'
                name='En contra'
                scale='sqrt'
                domain={['auto', 'auto']}
                tickLine={false}
                axisLine={{ stroke: '#c9cdd4' }}
                tick={{ fill: '#5b6270', fontSize: 12 }}
              >
                <Label
                  value='En contra'
                  offset={-18}
                  position='insideBottom'
                  style={{ fill: '#5b6270', fontSize: 12 }}
                />
              </XAxis>
              <YAxis
                type='number'
                dataKey='likes'
                name='A favor'
                scale='sqrt'
                domain={['auto', 'auto']}
                tickLine={false}
                axisLine={{ stroke: '#c9cdd4' }}
                tick={{ fill: '#5b6270', fontSize: 12 }}
              >
                <Label
                  value='A favor'
                  angle={-90}
                  position='insideLeft'
                  style={{ fill: '#5b6270', fontSize: 12, textAnchor: 'middle' }}
                />
              </YAxis>
              <Tooltip
                cursor={{ stroke: '#c9cdd4' }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className='rounded-md border border-border bg-background px-3 py-2 text-sm shadow-sm'>
                        <p className='font-medium text-foreground'>{data.name}</p>
                        <p className='mt-1 tabular-nums text-muted-foreground'>
                          {data.likes} a favor · {data.dislikes} en contra
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Scatter
                name='Electivas'
                data={chartData}
                fill='#1e3f8a'
                fillOpacity={0.75}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
