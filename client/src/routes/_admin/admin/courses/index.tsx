import { useMutation, useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { BookOpen, Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { CourseStatusBadge } from '@/components/admin/CourseStatusBadge';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { adminCoursesQuery, useInvalidate } from '@/hooks/useAdmin';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { deleteCourse, setCourseStatus } from '@/services/adminCourses';
import { queryKeys } from '@/services/queryKeys';
import type { AdminCourse } from '@/types/api';

export const Route = createFileRoute('/_admin/admin/courses/')({
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).catch(1).default(1),
    status: z.enum(['enabled', 'disabled']).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Courses · Admin · Harvee' }] }),
  component: AdminCoursesPage,
});

const FILTERS = [
  { label: 'All', value: undefined },
  { label: 'Enabled', value: 'enabled' },
  { label: 'Disabled', value: 'disabled' },
] as const;

function AdminCoursesPage() {
  const { page, status } = Route.useSearch();
  const courses = useQuery(adminCoursesQuery(page, status));
  const invalidate = useInvalidate();
  const [toDelete, setToDelete] = useState<AdminCourse | null>(null);

  const toggle = useMutation({
    mutationFn: (c: AdminCourse) =>
      setCourseStatus(c.id, c.status === 'enabled' ? 'disabled' : 'enabled'),
    onSuccess: async (c) => {
      toast.success(`${c.title} is now ${c.status}`);
      await invalidate(queryKeys.courses.all);
    },
    onError: (err) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (c: AdminCourse) => deleteCourse(c.id),
    onSuccess: async (_d, c) => {
      toast.success(`Deleted ${c.title}`);
      setToDelete(null);
      await invalidate(queryKeys.courses.all);
    },
    // 409: the course has enrollments or tests; the server says to disable it instead.
    onError: (err) => {
      setToDelete(null);
      toast.error(err.message);
    },
  });

  return (
    <>
      <PageHeader
        title="Courses"
        description="Create, edit, enable or disable courses."
        actions={
          <Link to="/admin/courses/new" className={buttonVariants()}>
            <Plus aria-hidden /> New course
          </Link>
        }
      />

      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = status === f.value;
          return (
            <Link
              key={f.label}
              to="/admin/courses"
              search={{ page: 1, status: f.value }}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-bold transition-colors duration-150',
                active
                  ? 'border-primary bg-success-surface text-primary-strong'
                  : 'border-border hover:bg-muted',
              )}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      {courses.isPending ? (
        <LoadingState rows={4} label="Loading courses" className="[&>div]:h-14" />
      ) : courses.isError ? (
        <ErrorState message={courses.error.message} onRetry={() => void courses.refetch()} />
      ) : courses.data.items.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title={status ? `No ${status} courses` : 'No courses yet'}
          message="Create a course, then add tests to it."
          action={
            <Link to="/admin/courses/new" className={buttonVariants()}>
              <Plus aria-hidden /> New course
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border-2 border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden sm:table-cell">Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.data.items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-xs font-bold whitespace-normal">
                      <Link
                        to="/admin/courses/$courseId"
                        params={{ courseId: c.id }}
                        className="inline-flex min-h-11 items-center text-primary-strong underline-offset-4 hover:underline"
                      >
                        {c.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <CourseStatusBadge status={c.status} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {formatDate(c.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Link
                          to="/admin/courses/$courseId/edit"
                          params={{ courseId: c.id }}
                          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                          aria-label={`Edit ${c.title}`}
                        >
                          <Pencil aria-hidden />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${c.status === 'enabled' ? 'Disable' : 'Enable'} ${c.title}`}
                          title={c.status === 'enabled' ? 'Disable' : 'Enable'}
                          disabled={toggle.isPending && toggle.variables.id === c.id}
                          onClick={() => toggle.mutate(c)}
                        >
                          {c.status === 'enabled' ? (
                            <PowerOff aria-hidden />
                          ) : (
                            <Power aria-hidden />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          aria-label={`Delete ${c.title}`}
                          title="Delete"
                          onClick={() => setToDelete(c)}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination meta={courses.data.meta} />
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete “${toDelete?.title ?? ''}”?`}
        description={
          <p>
            This cannot be undone. A course with enrollments or tests can&apos;t be deleted: disable
            it instead.
          </p>
        }
        confirmLabel={remove.isPending ? 'Deleting…' : 'Delete course'}
        destructive
        pending={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
      />
    </>
  );
}
