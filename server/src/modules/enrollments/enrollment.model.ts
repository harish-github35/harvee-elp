import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

export interface IEnrollment {
  student: Types.ObjectId;
  course: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type EnrollmentDoc = HydratedDocument<IEnrollment>;

const enrollmentSchema = new Schema<IEnrollment>(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  },
  { timestamps: true },
);

// One enrollment per (student, course). A second one is an E11000, which the service turns into 409.
enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ course: 1, createdAt: -1 });

export const Enrollment = model<IEnrollment>('Enrollment', enrollmentSchema);
