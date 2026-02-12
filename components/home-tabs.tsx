'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ElectivesList, type SubjectWithStats } from './electives-list';
import { StatsDashboard } from './stats-dashboard';
import { MessageSquare, BarChart3 } from 'lucide-react';

interface HomeTabsProps {
    subjects: SubjectWithStats[];
}

export function HomeTabs({ subjects }: HomeTabsProps) {
    return (
        <Tabs defaultValue="opiniones" className="w-full">
            <div className="flex justify-center mb-8">
                <TabsList className="grid w-full max-w-md grid-cols-2">
                    <TabsTrigger value="opiniones" className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4" />
                        Opiniones
                    </TabsTrigger>
                    <TabsTrigger value="stats" className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4" />
                        Ranking
                    </TabsTrigger>
                </TabsList>
            </div>

            <TabsContent value="opiniones" className="space-y-6">
                <ElectivesList subjects={subjects} />
            </TabsContent>

            <TabsContent value="stats">
                <StatsDashboard subjects={subjects} />
            </TabsContent>
        </Tabs>
    );
}
