import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';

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
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { applyServerErrors } from '@/lib/forms';
import { LETTERS } from '@/lib/letters';
import { questionSchema, type QuestionValues } from '@/schemas/test';
import type { AdminQuestion } from '@/services/adminTests';

const EMPTY: QuestionValues = {
  text: '',
  options: [{ text: '' }, { text: '' }],
  correctOptionIndex: 0,
};

function toValues(q: AdminQuestion | null): QuestionValues {
  if (!q) return EMPTY;
  return {
    text: q.text,
    options: q.options.map((o) => ({ text: o.text })),
    correctOptionIndex: Math.max(
      0,
      q.options.findIndex((o) => o.id === q.correctOptionId),
    ),
  };
}

/**
 * Add or edit a question: 2 to 6 options (useFieldArray) and a radio for the correct one,
 * sent as `correctOptionIndex`. A 409 (questions locked) shows the server's message.
 */
export function QuestionDialog({
  open,
  question,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  /** null: add a new question. */
  question: AdminQuestion | null;
  onOpenChange: (open: boolean) => void;
  onSave: (values: QuestionValues) => Promise<unknown>;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<QuestionValues>({
    resolver: zodResolver(questionSchema),
    defaultValues: toValues(question),
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'options' });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    if (open) form.reset(toValues(question));
  }, [open, question, form]);

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSave(values);
      close(false);
    } catch (err) {
      setFormError(
        applyServerErrors(err, form.setError, ['text', 'options', 'correctOptionIndex']),
      );
    }
  });

  const close = (next: boolean) => {
    if (!next) setFormError(null);
    onOpenChange(next);
  };

  const correct = useWatch({ control: form.control, name: 'correctOptionIndex' });

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] gap-5 overflow-y-auto rounded-2xl p-6 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {question ? 'Edit question' : 'Add question'}
          </DialogTitle>
          <DialogDescription>
            2 to 6 options. Pick the correct one with the radio button.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          <FormAlert message={formError} />
          <FormField label="Question" error={errors.text?.message}>
            <Textarea rows={3} autoFocus {...form.register('text')} />
          </FormField>

          <fieldset className="space-y-3">
            <legend id="options-legend" className="mb-2 text-sm font-bold">
              Options (choose the correct one)
            </legend>
            <Controller
              control={form.control}
              name="correctOptionIndex"
              render={({ field }) => (
                <RadioGroupPrimitive.Root
                  aria-labelledby="options-legend"
                  value={String(field.value)}
                  onValueChange={(v) => field.onChange(Number(v))}
                  className="space-y-2"
                >
                  {fields.map((f, i) => {
                    const err = errors.options?.[i]?.text?.message;
                    return (
                      <div key={f.id} className="space-y-1">
                        <div className="flex items-center gap-2">
                          <RadioGroupPrimitive.Item
                            value={String(i)}
                            aria-label={`Option ${LETTERS[i]} is correct`}
                            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-border font-extrabold data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                          >
                            {LETTERS[i]}
                          </RadioGroupPrimitive.Item>
                          <Input
                            aria-label={`Option ${LETTERS[i]} text`}
                            aria-invalid={err ? true : undefined}
                            {...form.register(`options.${i}.text`)}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            aria-label={`Remove option ${LETTERS[i]}`}
                            disabled={fields.length <= 2}
                            onClick={() => {
                              remove(i);
                              // Keep the correct mark on the same option, or move it into range.
                              if (correct === i) form.setValue('correctOptionIndex', 0);
                              else if (correct > i)
                                form.setValue('correctOptionIndex', correct - 1);
                            }}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                        {err && (
                          <p className="pl-13 text-sm font-semibold text-destructive">{err}</p>
                        )}
                      </div>
                    );
                  })}
                </RadioGroupPrimitive.Root>
              )}
            />
            {errors.options?.root?.message && (
              <p className="text-sm font-semibold text-destructive">
                {errors.options.root.message}
              </p>
            )}
            {errors.correctOptionIndex?.message && (
              <p className="text-sm font-semibold text-destructive">
                {errors.correctOptionIndex.message}
              </p>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={fields.length >= 6}
              onClick={() => append({ text: '' })}
            >
              <Plus aria-hidden /> Add option
            </Button>
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Save question'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
