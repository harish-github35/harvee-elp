import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';

import { LETTERS } from '@/lib/letters';
import { cn } from '@/lib/utils';
import type { StudentQuestion } from '@/types/api';

/**
 * One question with its options as a Radix RadioGroup (arrow keys move and select).
 * States: default, selected, disabled (DESIGN.md section 5).
 */
export function QuestionPanel({
  question,
  index,
  total,
  selectedOptionId,
  disabled,
  onSelect,
}: {
  question: StudentQuestion;
  index: number;
  total: number;
  selectedOptionId?: string;
  disabled?: boolean;
  onSelect: (optionId: string) => void;
}) {
  const headingId = `q-${question.id}-text`;
  return (
    <section aria-labelledby={headingId} className="space-y-5">
      <p className="label-caps text-muted-foreground">
        Question {index + 1} of {total}
      </p>
      <h2 id={headingId} className="text-xl leading-snug font-bold sm:text-2xl">
        {question.text}
      </h2>
      <RadioGroupPrimitive.Root
        aria-labelledby={headingId}
        value={selectedOptionId ?? ''}
        onValueChange={onSelect}
        disabled={disabled}
        className="grid gap-3"
      >
        {question.options.map((option, i) => {
          const selected = option.id === selectedOptionId;
          return (
            <RadioGroupPrimitive.Item
              key={option.id}
              value={option.id}
              className={cn(
                'group flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg border-2 border-b-4 border-border bg-background px-3 py-2 text-left transition-colors duration-150 outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                'data-[state=checked]:border-primary data-[state=checked]:bg-success-surface',
                'disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-background data-[state=checked]:disabled:hover:bg-success-surface',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-border text-sm font-extrabold',
                  selected && 'border-primary bg-primary text-primary-foreground',
                )}
              >
                {LETTERS[i]}
              </span>
              <span className="flex-1 font-semibold">{option.text}</span>
              <span
                aria-hidden
                className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-border group-data-[state=checked]:border-primary-strong"
              >
                <RadioGroupPrimitive.Indicator className="size-2.5 rounded-full bg-primary-strong" />
              </span>
            </RadioGroupPrimitive.Item>
          );
        })}
      </RadioGroupPrimitive.Root>
      <p className="text-sm text-muted-foreground">
        Tip: press {LETTERS.slice(0, question.options.length).join(', ')} to choose an answer.
      </p>
    </section>
  );
}
