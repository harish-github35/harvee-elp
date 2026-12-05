import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';

import { CourseForm } from '@/components/admin/CourseForm';
import { PageHeader } from '@/components/common/PageHeader';
import { useInvalidate } from '@/hooks/useAdmin';
import { createCourse } from '@/services/adminCourses';
import { queryKeys } from '@/services/queryKeys';

export const Route = createFileRoute('/_admin/admin/courses/new')({
  head: () => ({ meta: [{ title: 'New course · Admin · Harvee' }] }),
  component: NewCoursePage,
});

function NewCoursePage() {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  return (
    <>
      <PageHeader
        title="New course"
        description="New courses are enabled, so students see them at once."
      />
      <CourseForm
        defaultValues={{ title: '', description: '', thumbnailUrl: '' }}
        submitLabel="Create course"
        onCancel={() => void navigate({ to: '/admin/courses' })}
        onSubmit={async (values) => {
          const course = await createCourse({
            title: values.title,
            description: values.description,
            ...(values.thumbnailUrl ? { thumbnailUrl: values.thumbnailUrl } : {}),
          });
          await invalidate(queryKeys.courses.all);
          toast.success(`Created ${course.title}`);
          await navigate({ to: '/admin/courses/$courseId', params: { courseId: course.id } });
        }}
      />
    </>
  );
}
