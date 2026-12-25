import { UserModel } from './models/User';

/** One atomic upsert, so parallel first requests cannot create the same user twice. */
export function touchUser(telegramId: number, username: string | null) {
  return UserModel.findOneAndUpdate(
    { telegramId },
    { $set: { lastOpenedAt: new Date(), ...(username ? { telegramUsername: username } : {}) } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}
