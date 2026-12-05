import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export const COURSE_STATUSES = ['enabled', 'disabled'] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export interface ICourse {
  title: string;
  description: string;
  thumbnailUrl?: string;
  status: CourseStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type CourseDoc = HydratedDocument<ICourse>;

const courseSchema = new Schema<ICourse>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    thumbnailUrl: { type: String, trim: true, maxlength: 2048 },
    status: { type: String, enum: COURSE_STATUSES, required: true, default: 'enabled' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

// Titles are unique ignoring case ("Intro" and "intro" collide): strength 2 = case-insensitive.
courseSchema.index({ title: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
courseSchema.index({ status: 1, createdAt: -1 });

export const Course = model<ICourse>('Course', courseSchema);
