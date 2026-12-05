import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { StudentQuestion } from '@/types/api';

/** Numbered buttons: answered (green + check), unanswered (plain), current (dark ring). */
export function QuestionNavigator({
  questions,
  answers,
  current,
  onGo,
}: {
  questions: StudentQuestion[];
  answers: Record<string, string>;
  current: number;
  onGo: (index: number) => void;
}) {
  const answered = questions.filter((q) => answers[q.id]).length;
  return (
    <nav aria-label="Questions" className="space-y-3">
      <p className="text-sm font-bold">
        {answered} of {questions.length} answered
      </p>
      <ol className="flex flex-wrap gap-2">
        {questions.map((q, i) => {
          const isAnswered = Boolean(answers[q.id]);
          const isCurrent = i === current;
          return (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => onGo(i)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Question ${i + 1}, ${isAnswered ? 'answered' : 'not answered'}`}
                className={cn(
                  'relative flex size-11 cursor-pointer items-center justify-center rounded-lg border-2 text-sm font-extrabold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  isAnswered
                    ? 'border-success-border bg-success-surface text-success'
                    : 'border-border bg-background hover:bg-muted',
                  isCurrent && 'ring-2 ring-foreground ring-offset-2',
                )}
              >
                {i + 1}
                {isAnswered && (
                  <Check
                    aria-hidden
                    className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-primary-strong p-0.5 text-white"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
