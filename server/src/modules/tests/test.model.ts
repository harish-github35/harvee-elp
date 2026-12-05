import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export interface IOption {
  _id: Types.ObjectId;
  text: string;
}

export interface IQuestion {
  _id: Types.ObjectId;
  text: string;
  options: IOption[];
  /** The `_id` of the correct option. Never sent to a student before they submit. */
  correctOptionId: Types.ObjectId;
}

export interface ITest {
  course: Types.ObjectId;
  title: string;
  durationMinutes: number;
  isActive: boolean;
  questions: IQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

export type TestDoc = HydratedDocument<ITest>;

const optionSchema = new Schema<IOption>({
  text: { type: String, required: true, trim: true, maxlength: 500 },
});

const questionSchema = new Schema<IQuestion>({
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  options: {
    type: [optionSchema],
    validate: {
      validator: (o: unknown[]) => o.length >= 2 && o.length <= 6,
      message: 'A question needs 2 to 6 options',
    },
  },
  correctOptionId: { type: Schema.Types.ObjectId, required: true },
});

const testSchema = new Schema<ITest>(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    durationMinutes: { type: Number, required: true, min: 1, max: 180, validate: Number.isInteger },
    isActive: { type: Boolean, required: true, default: false },
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true },
);

// A title is unique within its course, ignoring case.
testSchema.index(
  { course: 1, title: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);

export const Test = model<ITest>('Test', testSchema);
