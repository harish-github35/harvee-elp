import mongoose from 'mongoose';

/** Global Mongoose settings. Call once before using any model (server start and test setup). */
export function configureMongoose(): void {
  // Strips `$`-operators from user-supplied query filters (NoSQL injection defence).
  mongoose.set('sanitizeFilter', true);
}
