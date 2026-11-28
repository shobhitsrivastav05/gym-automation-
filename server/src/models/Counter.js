import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

export const Counter = mongoose.model('Counter', counterSchema);

export async function getNextSequence(name, startAt = 1001) {
  const existing = await Counter.findById(name);
  if (!existing) {
    const created = await Counter.findOneAndUpdate(
      { _id: name },
      { $setOnInsert: { seq: startAt } },
      { upsert: true, new: true }
    );
    return created.seq;
  }
  const updated = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true }
  );
  return updated.seq;
}
