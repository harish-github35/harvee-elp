import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const ATTEMPT_STATUSES = ['in_progress', 'submitted'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export interface IAnswer {
  questionId: Types.ObjectId;
  selectedOptionId: Types.ObjectId;
}

export interface IAttempt {
  student: Types.ObjectId;
  test: Types.ObjectId;
  status: AttemptStatus;
  autoSubmitted: boolean;
  startedAt: Date;
  expiresAt: Date;
  answers: IAnswer[];
  score?: number;
  total?: number;
  percentage?: number;
  createdAt: Date;
  updatedAt: Date;
}

export type AttemptDoc = HydratedDocument<IAttempt>;

const answerSchema = new Schema<IAnswer>(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    selectedOptionId: { type: Schema.Types.ObjectId, required: true },
  },
  { _id: false },
);

// Step 6 only needs this model to enforce "questions lock once an attempt exists".
// Step 7 adds the start / autosave / submit / finalizeExpired logic on top of it.
const attemptSchema = new Schema<IAttempt>(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    test: { type: Schema.Types.ObjectId, ref: 'Test', required: true },
    status: { type: String, enum: ATTEMPT_STATUSES, required: true, default: 'in_progress' },
    autoSubmitted: { type: Boolean, required: true, default: false },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    answers: { type: [answerSchema], default: [] },
    score: { type: Number },
    total: { type: Number },
    percentage: { type: Number },
  },
  { timestamps: true },
);

// One attempt ever per (student, test): resume only, no retakes.
attemptSchema.index({ student: 1, test: 1 }, { unique: true });
// For finalizeExpired: find in-progress attempts past their deadline.
attemptSchema.index({ status: 1, expiresAt: 1 });
attemptSchema.index({ test: 1 });

export const Attempt = model<IAttempt>('Attempt', attemptSchema);
