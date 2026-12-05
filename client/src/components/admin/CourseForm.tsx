import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { applyServerErrors } from '@/lib/forms';
import { courseSchema, type CourseValues } from '@/schemas/course';
import { ApiError } from '@/services/errors';

/** Create/edit form. A duplicate title (409) shows on the title field. */
export function CourseForm({
  defaultValues,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaultValues: CourseValues;
  submitLabel: string;
  onSubmit: (values: CourseValues) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CourseValues>({ resolver: zodResolver(courseSchema), defaultValues });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        form.setError('title', { type: 'server', message: err.message });
        return;
      }
      setFormError(applyServerErrors(err, form.setError, ['title', 'description', 'thumbnailUrl']));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-5">
      <FormAlert message={formError} />
      <FormField label="Title" error={errors.title?.message}>
        <Input autoFocus {...form.register('title')} />
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        <Textarea rows={5} {...form.register('description')} />
      </FormField>
      <FormField
        label="Thumbnail URL (optional)"
        error={errors.thumbnailUrl?.message}
        hint="An http or https image address. Leave empty for no thumbnail."
      >
        <Input
          type="url"
          inputMode="url"
          placeholder="https://…"
          {...form.register('thumbnailUrl')}
        />
      </FormField>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
