import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, notFound, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ClipboardList, Pencil, Users } from 'lucide-react';
import { z } from 'zod';

import { CourseStatusBadge } from '@/components/admin/CourseStatusBadge';
import { CourseTestsTab } from '@/components/admin/CourseTestsTab';
import { EnrolledStudentsTab } from '@/components/admin/EnrolledStudentsTab';
import { CourseThumb } from '@/components/courses/CourseThumb';
import { buttonVariants } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { adminCourseQuery } from '@/hooks/useAdmin';
import { ApiError } from '@/services/errors';

export const Route = createFileRoute('/_admin/admin/courses/$courseId/')({
  validateSearch: z.object({
    tab: z.enum(['tests', 'students']).catch('tests').default('tests'),
    page: z.coerce.number().int().min(1).catch(1).default(1),
  }),
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(adminCourseQuery(params.courseId));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) throw notFound();
      throw err;
    }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.title ?? 'Course'} · Admin · Harvee` }],
  }),
  component: AdminCourseDetailPage,
});

function AdminCourseDetailPage() {
  const { courseId } = Route.useParams();
  const { tab, page } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: course } = useQuery({
    ...adminCourseQuery(courseId),
    initialData: Route.useLoaderData(),
  });

  return (
    <div className="space-y-6">
      <Link
        to="/admin/courses"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary-strong hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" /> All courses
      </Link>

      <section className="grid gap-6 md:grid-cols-[16rem_1fr]">
        <CourseThumb url={course.thumbnailUrl} className="rounded-2xl border-2 border-border" />
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1>{course.title}</h1>
            <CourseStatusBadge status={course.status} />
          </div>
          <p className="whitespace-pre-line text-muted-foreground">{course.description}</p>
          <Link
            to="/admin/courses/$courseId/edit"
            params={{ courseId }}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            <Pencil aria-hidden /> Edit course
          </Link>
        </div>
      </section>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          void navigate({ search: { tab: value as 'tests' | 'students', page: 1 }, replace: true })
        }
      >
        <TabsList className="gap-1 rounded-xl bg-muted p-1">
          <TabsTrigger value="tests">
            <ClipboardList aria-hidden /> Tests
          </TabsTrigger>
          <TabsTrigger value="students">
            <Users aria-hidden /> Enrolled students
          </TabsTrigger>
        </TabsList>
        <TabsContent value="tests" className="pt-4">
          <CourseTestsTab courseId={courseId} />
        </TabsContent>
        <TabsContent value="students" className="pt-4">
          <EnrolledStudentsTab courseId={courseId} page={page} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
