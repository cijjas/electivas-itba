'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Trophy } from 'lucide-react';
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
    <div className='space-y-12 mt-8'>

      {/* Chart Section */}
      <div>
        <div className='text-center mb-6'>
          <h2 className='text-3xl font-bold text-gray-800 mb-2'>
            Likes vs Dislikes
          </h2>
          <p className='text-muted-foreground'>
            Distribución de opiniones (escala raíz cuadrada para visualizar mejor las diferencias)
          </p>
        </div>

        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart
              margin={{
                top: 20,
                right: 20,
                bottom: 20,
                left: 20,
              }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.5} />
              <XAxis
                type="number"
                dataKey="dislikes"
                name="Dislikes"
                scale="sqrt"
                domain={['auto', 'auto']}
                tickLine={false}
                axisLine={false}
              >
                <Label value="Dislikes" offset={-10} position="insideBottom" style={{ fill: '#666' }} />
              </XAxis>
              <YAxis
                type="number"
                dataKey="likes"
                name="Likes"
                scale="sqrt"
                domain={['auto', 'auto']}
                tickLine={false}
                axisLine={false}
              >
                <Label value="Likes" angle={-90} position="insideLeft" style={{ fill: '#666' }} />
              </YAxis>
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-white/95 backdrop-blur border shadow-xl p-3 rounded-lg text-sm z-50">
                        <p className="font-bold mb-1 text-base">{data.name}</p>
                        <div className="flex gap-4">
                          <p className="text-green-600 font-medium">Likes: {data.likes}</p>
                          <p className="text-red-600 font-medium">Dislikes: {data.dislikes}</p>
                        </div>
                        <p className="text-gray-500 text-xs mt-2 border-t pt-1">Total Votos: {data.totalVotes}</p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Scatter
                name="Electivas"
                data={chartData}
                fill="#3b82f6"
                fillOpacity={0.8}
                stroke="#2563eb"
                strokeWidth={1}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table Section */}
      <div>
        <div className='text-center mb-6'>
          <h2 className='text-3xl font-bold text-gray-800 mb-2'>
            Ranking Global
          </h2>
          <p className='text-muted-foreground'>
            Todas las electivas ordenadas por aprobación y cantidad de votos
          </p>
        </div>

        <div className='rounded-md border'>
          <Table>
            <TableHeader className='bg-gray-50'>
              <TableRow>
                <TableHead className='w-16'>Posición</TableHead>
                <TableHead>Electiva</TableHead>
                <TableHead className='text-center'>Aprobación</TableHead>
                <TableHead className='text-center'>Likes</TableHead>
                <TableHead className='text-center'>Dislikes</TableHead>
                <TableHead className='text-center'>Comentarios</TableHead>
                <TableHead className='text-center'>Total Votos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {globalRanking.map((subject, index) => {
                const approvalColor =
                  subject.aprobacion >= 80
                    ? 'bg-green-100 text-green-800'
                    : subject.aprobacion >= 60
                      ? 'bg-blue-100 text-blue-800'
                      : subject.aprobacion >= 40
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-red-100 text-red-800';

                return (
                  <TableRow key={subject.subject_id}>
                    <TableCell className='font-medium'>
                      {index === 0 && (
                        <Trophy className='h-4 w-4 inline mr-1 text-yellow-500' />
                      )}
                      {index === 1 && (
                        <Trophy className='h-4 w-4 inline mr-1 text-gray-400' />
                      )}
                      {index === 2 && (
                        <Trophy className='h-4 w-4 inline mr-1 text-amber-600' />
                      )}
                      {index + 1}
                    </TableCell>
                    <TableCell className='font-medium'>
                      {subject.name}
                      <div className='text-xs text-muted-foreground'>
                        {subject.subject_id}
                      </div>
                    </TableCell>
                    <TableCell className='text-center'>
                      <Badge className={approvalColor}>
                        {subject.aprobacion}%
                      </Badge>
                    </TableCell>
                    <TableCell className='text-center text-green-600'>
                      {subject.likes}
                    </TableCell>
                    <TableCell className='text-center text-red-600'>
                      {subject.dislikes}
                    </TableCell>
                    <TableCell className='text-center text-blue-600'>
                      {subject.commentCount}
                    </TableCell>
                    <TableCell className='text-center font-semibold'>
                      {subject.totalVotes}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}


