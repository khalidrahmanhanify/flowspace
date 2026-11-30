import { useState } from 'react';
import { ProjectFormDialog } from '@/features/projects/ProjectFormDialog';
import { TaskFormDialog, type TaskDefaults } from '@/features/tasks/TaskFormDialog';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { EventFormDialog } from '@/features/events/EventFormDialog';
import { InviteDialog } from '@/features/team/InviteDialog';
import { WorkspaceHeader } from './WorkspaceHeader';
import { ProjectsTeamCard } from './ProjectsTeamCard';
import { AverageTimeCard, TaskCompletedCard, UpcomingEventCard } from './InsightCards';
import { MyTaskCard } from './MyTaskCard';
import { TimeTrackingDialog } from './TimeTrackingDialog';

export default function DashboardPage() {
  const [projectOpen, setProjectOpen] = useState(false);
  const [taskDefaults, setTaskDefaults] = useState<TaskDefaults | null>(null);
  const [eventOpen, setEventOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  return (
    <>
      <WorkspaceHeader onInvite={() => setInviteOpen(true)} />
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:mt-7 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.71fr)] xl:gap-6">
        <ProjectsTeamCard onCreateProject={() => setProjectOpen(true)} />
        <div className="flex flex-col gap-5 xl:gap-6">
          <TaskCompletedCard />
          <AverageTimeCard onOpen={() => setTimeOpen(true)} />
          <UpcomingEventCard onCreate={() => setEventOpen(true)} />
        </div>
        <MyTaskCard
          className="md:col-span-2 xl:col-span-1"
          onAddTask={(d) => setTaskDefaults(d)}
          onOpenTask={setDetailId}
        />
      </div>

      <ProjectFormDialog open={projectOpen} onOpenChange={setProjectOpen} />
      <TaskFormDialog
        open={!!taskDefaults}
        onOpenChange={(o) => !o && setTaskDefaults(null)}
        defaults={taskDefaults ?? undefined}
      />
      <EventFormDialog open={eventOpen} onOpenChange={setEventOpen} />
      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      <TimeTrackingDialog open={timeOpen} onOpenChange={setTimeOpen} />
      <TaskDetailDialog taskId={detailId} onClose={() => setDetailId(null)} />
    </>
  );
}
