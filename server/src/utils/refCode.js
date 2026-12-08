import { Counter } from '../models/Counter.js';

export async function generateRefCode(date = new Date()) {
  const year = new Date(date).getFullYear();
  const counter = await Counter.findOneAndUpdate(
    { _id: `item-${year}` },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return `CL-${year}-${String(counter.seq).padStart(4, '0')}`;
}
