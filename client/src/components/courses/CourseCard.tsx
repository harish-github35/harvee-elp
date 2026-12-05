import { Link } from '@tanstack/react-router';
import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';

import type { Course } from '@/types/api';

import { CourseThumb } from './CourseThumb';

/** A course tile linking to its detail page. */
export function CourseCard({
  course,
  enrolled,
  children,
}: {
  course: Course;
  enrolled?: boolean;
  children?: ReactNode;
}) {
  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border-2 border-border bg-card transition-colors duration-150 hover:border-primary">
      <CourseThumb url={course.thumbnailUrl} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-lg">
          <Link
            to="/courses/$courseId"
            params={{ courseId: course.id }}
            className="underline-offset-4 hover:underline after:absolute after:inset-0 after:rounded-2xl"
          >
            {course.title}
          </Link>
        </h3>
        <p className="line-clamp-3 text-sm text-muted-foreground">{course.description}</p>
        {enrolled && (
          <p className="mt-auto flex items-center gap-1.5 pt-1 text-sm font-bold text-success">
            <CheckCircle2 aria-hidden className="size-4" /> Enrolled
          </p>
        )}
        {children}
      </div>
    </article>
  );
}
