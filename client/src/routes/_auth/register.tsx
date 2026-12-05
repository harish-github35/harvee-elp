import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { applyServerErrors } from '@/lib/forms';
import { homeFor, safeRedirect } from '@/lib/redirect';
import { registerSchema, type RegisterValues } from '@/schemas/auth';
import { login, register } from '@/services/auth';
import { ApiError } from '@/services/errors';
import { queryKeys } from '@/services/queryKeys';

export const Route = createFileRoute('/_auth/register')({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: 'Create account · Harvee' }] }),
  component: RegisterPage,
});

function RegisterPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  // Register creates a student account; then sign in with the same credentials.
  const mutation = useMutation({
    mutationFn: async (values: RegisterValues) => {
      await register(values);
      return login({ email: values.email, password: values.password });
    },
    onSuccess: async (user) => {
      queryClient.setQueryData(queryKeys.auth.me, user);
      toast.success(`Welcome, ${user.name}!`);
      await navigate({ to: safeRedirect(redirect) ?? homeFor(user), replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        form.setError('email', { type: 'server', message: err.message });
        return setFormError(null);
      }
      setFormError(applyServerErrors(err, form.setError, ['name', 'email', 'password']));
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    mutation.mutate(values);
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl">Create your account</h1>
        <p className="text-muted-foreground">
          Join as a student to enrol in courses and take tests.
        </p>
      </div>
      <FormAlert message={formError} />
      <FormField label="Name" error={errors.name?.message}>
        <Input autoComplete="name" autoFocus {...form.register('name')} />
      </FormField>
      <FormField label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...form.register('email')} />
      </FormField>
      <FormField
        label="Password"
        error={errors.password?.message}
        hint="8 to 72 characters, with at least one letter and one digit."
      >
        <Input type="password" autoComplete="new-password" {...form.register('password')} />
      </FormField>
      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating account…' : 'Create account'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          to="/login"
          search={{ redirect }}
          className="inline-flex min-h-11 items-center font-bold text-primary-strong underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
