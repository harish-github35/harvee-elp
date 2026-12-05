import { CheckCircle2, CircleSlash, XCircle } from 'lucide-react';

import { LETTERS } from '@/lib/letters';
import { cn } from '@/lib/utils';
import type { AttemptReview } from '@/types/api';

type Question = AttemptReview['questions'][number];

/**
 * A static review of one question: "Your answer" / "Correct answer" with icon, colour and label,
 * and "No answer" when the student left it empty (DESIGN.md section 5).
 */
export function ReviewQuestion({ question, index }: { question: Question; index: number }) {
  const answered = question.selectedOptionId !== null;
  const outcome = !answered ? 'none' : question.isCorrect ? 'correct' : 'wrong';
  return (
    <li className="space-y-4 rounded-2xl border-2 border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-lg leading-snug font-bold sm:text-xl">
          <span className="text-muted-foreground">{index + 1}. </span>
          {question.text}
        </h2>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold',
            outcome === 'correct' && 'border-success-border bg-success-surface text-success',
            outcome === 'wrong' && 'border-destructive bg-error-surface text-destructive',
            outcome === 'none' && 'border-border bg-muted text-foreground',
          )}
        >
          {outcome === 'correct' && <CheckCircle2 aria-hidden className="size-3.5" />}
          {outcome === 'wrong' && <XCircle aria-hidden className="size-3.5" />}
          {outcome === 'none' && <CircleSlash aria-hidden className="size-3.5" />}
          {outcome === 'correct' ? 'Correct' : outcome === 'wrong' ? 'Incorrect' : 'No answer'}
        </span>
      </div>
      <ul className="grid gap-2">
        {question.options.map((option, i) => {
          const isCorrect = option.id === question.correctOptionId;
          const isChosen = option.id === question.selectedOptionId;
          const labels = [isChosen && 'Your answer', isCorrect && 'Correct answer'].filter(Boolean);
          return (
            <li
              key={option.id}
              className={cn(
                'flex min-h-12 items-center gap-3 rounded-lg border-2 px-3 py-2',
                isCorrect && 'border-success-border bg-success-surface',
                isChosen && !isCorrect && 'border-destructive bg-error-surface',
                !isCorrect && !isChosen && 'border-border',
              )}
            >
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-border bg-background text-sm font-extrabold"
              >
                {LETTERS[i]}
              </span>
              <span className="flex-1 font-semibold">{option.text}</span>
              {labels.length > 0 && (
                <span
                  className={cn(
                    'flex items-center gap-1 text-sm font-bold',
                    isCorrect ? 'text-success' : 'text-destructive',
                  )}
                >
                  {isCorrect ? (
                    <CheckCircle2 aria-hidden className="size-4" />
                  ) : (
                    <XCircle aria-hidden className="size-4" />
                  )}
                  {labels.join(' · ')}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}
