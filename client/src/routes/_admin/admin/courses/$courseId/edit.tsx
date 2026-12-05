import { createFileRoute, notFound, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';

import { CourseForm } from '@/components/admin/CourseForm';
import { PageHeader } from '@/components/common/PageHeader';
import { adminCourseQuery, useInvalidate } from '@/hooks/useAdmin';
import { updateCourse } from '@/services/adminCourses';
import { ApiError } from '@/services/errors';
import { queryKeys } from '@/services/queryKeys';

export const Route = createFileRoute('/_admin/admin/courses/$courseId/edit')({
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(adminCourseQuery(params.courseId));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) throw notFound();
      throw err;
    }
  },
  // Always edit the latest values.
  staleTime: 0,
  head: () => ({ meta: [{ title: 'Edit course · Admin · Harvee' }] }),
  component: EditCoursePage,
});

function EditCoursePage() {
  const course = Route.useLoaderData();
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const back = () => navigate({ to: '/admin/courses/$courseId', params: { courseId: course.id } });
  return (
    <>
      <PageHeader title="Edit course" description={course.title} />
      <CourseForm
        defaultValues={{
          title: course.title,
          description: course.description,
          thumbnailUrl: course.thumbnailUrl ?? '',
        }}
        submitLabel="Save changes"
        onCancel={() => void back()}
        onSubmit={async (values) => {
          await updateCourse(course.id, {
            title: values.title,
            description: values.description,
            // An emptied field removes the thumbnail.
            thumbnailUrl: values.thumbnailUrl || null,
          });
          await invalidate(queryKeys.courses.all);
          toast.success('Course saved');
          await back();
        }}
      />
    </>
  );
}
