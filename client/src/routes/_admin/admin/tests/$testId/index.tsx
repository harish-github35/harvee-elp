import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, notFound, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, ListChecks, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { QuestionDialog } from '@/components/admin/QuestionDialog';
import { TestActiveBadge } from '@/components/admin/TestActiveBadge';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { EmptyState } from '@/components/common/states';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { adminTestQuery, useInvalidate } from '@/hooks/useAdmin';
import { applyServerErrors } from '@/lib/forms';
import { LETTERS } from '@/lib/letters';
import { cn } from '@/lib/utils';
import { testDetailsSchema, type QuestionValues, type TestDetailsValues } from '@/schemas/test';
import {
  addQuestion,
  deleteQuestion,
  deleteTest,
  editQuestion,
  setTestActive,
  updateTest,
  type AdminQuestion,
  type AdminTest,
} from '@/services/adminTests';
import { ApiError } from '@/services/errors';
import { queryKeys } from '@/services/queryKeys';

export const Route = createFileRoute('/_admin/admin/tests/$testId/')({
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(adminTestQuery(params.testId));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) throw notFound();
      throw err;
    }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.title ?? 'Test'} · Builder · Harvee` }],
  }),
  component: TestBuilderPage,
});

function TestBuilderPage() {
  const { testId } = Route.useParams();
  const navigate = useNavigate();
  const { data: test } = useQuery({
    ...adminTestQuery(testId),
    initialData: Route.useLoaderData(),
  });
  const invalidate = useInvalidate();
  const refresh = () =>
    invalidate(
      queryKeys.tests.detail(testId),
      queryKeys.courses.tests(test.courseId),
      queryKeys.tests.all,
    );

  const [editing, setEditing] = useState<AdminQuestion | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<AdminQuestion | null>(null);
  const [deleteTestOpen, setDeleteTestOpen] = useState(false);

  const active = useMutation({
    mutationFn: (isActive: boolean) => setTestActive(testId, isActive),
    onSuccess: async (t) => {
      toast.success(t.isActive ? 'Test activated: students can take it now' : 'Test deactivated');
      await refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const removeQuestion = useMutation({
    mutationFn: (q: AdminQuestion) => deleteQuestion(testId, q.id),
    onSuccess: async () => {
      toast.success('Question deleted');
      setToDelete(null);
      await refresh();
    },
    // 409: locked by attempts, or the last question of an active test.
    onError: (err) => {
      setToDelete(null);
      toast.error(err.message);
    },
  });

  const removeTest = useMutation({
    mutationFn: () => deleteTest(testId),
    onSuccess: async () => {
      toast.success(`Deleted ${test.title}`);
      await invalidate(queryKeys.courses.tests(test.courseId), queryKeys.tests.all);
      await navigate({ to: '/admin/courses/$courseId', params: { courseId: test.courseId } });
    },
    onError: (err) => {
      setDeleteTestOpen(false);
      toast.error(err.message);
    },
  });

  const saveQuestion = async (values: QuestionValues) => {
    if (editing) await editQuestion(testId, editing.id, values);
    else await addQuestion(testId, values);
    toast.success(editing ? 'Question saved' : 'Question added');
    await refresh();
  };

  const noQuestions = test.questions.length === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/courses/$courseId"
          params={{ courseId: test.courseId }}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary-strong hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" /> Back to course
        </Link>
        <Link
          to="/admin/tests/$testId/attempts"
          params={{ testId }}
          className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        >
          <Users aria-hidden /> Attempts
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1>{test.title}</h1>
        <TestActiveBadge active={test.isActive} />
      </div>

      <section aria-labelledby="details-heading" className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4 rounded-2xl border-2 border-border p-5">
          <h2 id="details-heading" className="text-xl">
            Details
          </h2>
          <TestDetailsForm key={test.updatedAt} test={test} onSaved={refresh} />
        </div>
        <div className="space-y-3 rounded-2xl border-2 border-border p-5">
          <h2 className="text-xl">Visibility</h2>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="active-switch" className="font-bold">
              Active (students can take it)
            </label>
            <Switch
              id="active-switch"
              checked={test.isActive}
              disabled={active.isPending || (noQuestions && !test.isActive)}
              aria-describedby="active-hint"
              onCheckedChange={(checked) => active.mutate(checked)}
            />
          </div>
          <p id="active-hint" className="text-sm text-muted-foreground">
            {noQuestions && !test.isActive
              ? 'Add at least one question before activating this test.'
              : test.isActive
                ? 'Students enrolled in the course see this test.'
                : 'Hidden from students until you activate it.'}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={() => setDeleteTestOpen(true)}
          >
            <Trash2 aria-hidden /> Delete test
          </Button>
        </div>
      </section>

      <section aria-labelledby="questions-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="questions-heading">Questions ({test.questions.length})</h2>
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus aria-hidden /> Add question
          </Button>
        </div>
        {noQuestions ? (
          <EmptyState
            icon={<ListChecks />}
            title="No questions yet"
            message="Add the first question. Each question has 2 to 6 options and one correct answer."
          />
        ) : (
          <ol className="space-y-4">
            {test.questions.map((q, i) => (
              <li key={q.id} className="space-y-3 rounded-2xl border-2 border-border p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="text-lg leading-snug">
                    <span className="text-muted-foreground">{i + 1}. </span>
                    {q.text}
                  </h3>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit question ${i + 1}`}
                      onClick={() => {
                        setEditing(q);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      aria-label={`Delete question ${i + 1}`}
                      onClick={() => setToDelete(q)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, oi) => {
                    const correct = o.id === q.correctOptionId;
                    return (
                      <li
                        key={o.id}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-sm font-semibold',
                          correct ? 'border-success-border bg-success-surface' : 'border-border',
                        )}
                      >
                        <span className="font-extrabold text-muted-foreground">{LETTERS[oi]}</span>
                        <span className="flex-1">{o.text}</span>
                        {correct && (
                          <span className="inline-flex items-center gap-1 text-success">
                            <CheckCircle2 aria-hidden className="size-4" /> Correct
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>

      <QuestionDialog
        open={dialogOpen}
        question={editing}
        onOpenChange={setDialogOpen}
        onSave={saveQuestion}
      />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this question?"
        description={<p>{toDelete?.text}</p>}
        confirmLabel={removeQuestion.isPending ? 'Deleting…' : 'Delete question'}
        destructive
        pending={removeQuestion.isPending}
        onConfirm={() => toDelete && removeQuestion.mutate(toDelete)}
      />
      <ConfirmDialog
        open={deleteTestOpen}
        onOpenChange={setDeleteTestOpen}
        title={`Delete “${test.title}”?`}
        description={
          <p>
            This cannot be undone. A test with attempts can&apos;t be deleted: deactivate it
            instead.
          </p>
        }
        confirmLabel={removeTest.isPending ? 'Deleting…' : 'Delete test'}
        destructive
        pending={removeTest.isPending}
        onConfirm={() => removeTest.mutate()}
      />
    </div>
  );
}

function TestDetailsForm({ test, onSaved }: { test: AdminTest; onSaved: () => Promise<unknown> }) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<TestDetailsValues>({
    resolver: zodResolver(testDetailsSchema),
    defaultValues: { title: test.title, durationMinutes: test.durationMinutes },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await updateTest(test.id, values);
      toast.success('Details saved');
      await onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        form.setError('title', { type: 'server', message: err.message });
        return;
      }
      setFormError(applyServerErrors(err, form.setError, ['title', 'durationMinutes']));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormAlert message={formError} />
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <FormField label="Title" error={errors.title?.message}>
          <Input {...form.register('title')} />
        </FormField>
        <FormField label="Duration (minutes)" error={errors.durationMinutes?.message}>
          <Input
            type="number"
            min={1}
            max={180}
            {...form.register('durationMinutes', { valueAsNumber: true })}
          />
        </FormField>
      </div>
      <Button type="submit" variant="secondary" disabled={isSubmitting || !isDirty}>
        {isSubmitting ? 'Saving…' : 'Save details'}
      </Button>
    </form>
  );
}
