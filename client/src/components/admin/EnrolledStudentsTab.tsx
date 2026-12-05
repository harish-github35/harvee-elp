import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';

import { Pagination } from '@/components/common/Pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { enrolledStudentsQuery } from '@/hooks/useAdmin';
import { formatDate, formatPercent } from '@/lib/format';

export function EnrolledStudentsTab({ courseId, page }: { courseId: string; page: number }) {
  const students = useQuery(enrolledStudentsQuery(courseId, page));
  if (students.isPending)
    return <LoadingState rows={3} label="Loading students" className="[&>div]:h-14" />;
  if (students.isError)
    return <ErrorState message={students.error.message} onRetry={() => void students.refetch()} />;
  if (students.data.items.length === 0) {
    return (
      <EmptyState
        icon={<Users />}
        title="No students enrolled yet"
        message="Students enrol from the course catalogue while the course is enabled."
      />
    );
  }
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border-2 border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead className="hidden md:table-cell">Enrolled</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead className="text-right">Average</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.data.items.map(({ id, student, enrolledAt, progress }) => (
              <TableRow key={id}>
                <TableCell>
                  <p className="font-bold">{student.name}</p>
                  <p className="text-sm text-muted-foreground">{student.email}</p>
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {formatDate(enrolledAt)}
                </TableCell>
                <TableCell className="min-w-40">
                  <p className="mb-1 text-sm font-semibold">
                    {progress.submittedCount} of {progress.activeTestCount} tests ·{' '}
                    {formatPercent(progress.progressPercentage)}
                  </p>
                  <Progress
                    value={progress.progressPercentage}
                    aria-label={`${student.name}: ${progress.submittedCount} of ${progress.activeTestCount} tests done`}
                    className="h-2"
                  />
                </TableCell>
                <TableCell className="text-right font-extrabold">
                  {formatPercent(progress.averagePercentage)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination meta={students.data.meta} />
    </div>
  );
}
