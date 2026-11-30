'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ElectivesList, type SubjectWithStats } from './electives-list';
import { StatsDashboard } from './stats-dashboard';

interface HomeTabsProps {
  subjects: SubjectWithStats[];
}

const triggerClass =
  'relative -mb-px rounded-none border-b-2 border-transparent bg-transparent px-0 pb-3 pt-0 text-[15px] font-medium text-muted-foreground shadow-none transition-colors hover:text-foreground data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none';

export function HomeTabs({ subjects }: HomeTabsProps) {
  return (
    <Tabs defaultValue='opiniones' className='w-full'>
      <TabsList className='h-auto w-full justify-start gap-8 rounded-none border-b border-border bg-transparent p-0'>
        <TabsTrigger value='opiniones' className={triggerClass}>
          Opiniones
        </TabsTrigger>
        <TabsTrigger value='stats' className={triggerClass}>
          Ranking
        </TabsTrigger>
      </TabsList>

      <TabsContent value='opiniones' className='mt-8'>
        <ElectivesList subjects={subjects} />
      </TabsContent>

      <TabsContent value='stats' className='mt-8'>
        <StatsDashboard subjects={subjects} />
      </TabsContent>
    </Tabs>
  );
}
