import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useInvalidate } from '@/hooks/useAdmin';
import { applyServerErrors } from '@/lib/forms';
import { testDetailsSchema, type TestDetailsValues } from '@/schemas/test';
import { createTest } from '@/services/adminTests';
import { ApiError } from '@/services/errors';
import { queryKeys } from '@/services/queryKeys';

/** Creates an (inactive) test in a course, then opens its builder. */
export function NewTestDialog({ courseId }: { courseId: string }) {
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const form = useForm<TestDetailsValues>({
    resolver: zodResolver(testDetailsSchema),
    defaultValues: { title: '', durationMinutes: 10 },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const test = await createTest(courseId, values);
      await invalidate(queryKeys.courses.tests(courseId));
      toast.success(`Created ${test.title}. Add questions, then activate it.`);
      setOpen(false);
      await navigate({ to: '/admin/tests/$testId', params: { testId: test.id } });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        form.setError('title', { type: 'server', message: err.message });
        return;
      }
      setFormError(applyServerErrors(err, form.setError, ['title', 'durationMinutes']));
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          form.reset();
          setFormError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden /> New test
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-5 rounded-2xl p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">New test</DialogTitle>
          <DialogDescription>
            New tests start inactive. Students see a test once you activate it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormAlert message={formError} />
          <FormField label="Title" error={errors.title?.message}>
            <Input autoFocus {...form.register('title')} />
          </FormField>
          <FormField
            label="Duration (minutes)"
            error={errors.durationMinutes?.message}
            hint="1 to 180 minutes."
          >
            <Input
              type="number"
              min={1}
              max={180}
              {...form.register('durationMinutes', { valueAsNumber: true })}
            />
          </FormField>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create test'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
