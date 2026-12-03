import type { BioSubscriber, NewBioSubscriber } from "@/server/domain/types";

/** Email addresses people left on a bio page. They belong to the page and go with it. */
export interface IBioSubscriberRepository {
  /** `false` when that address is already on this page's list. */
  add(subscriber: NewBioSubscriber): Promise<boolean>;
  count(userId: string): Promise<number>;
  /** Newest first. `query` keeps only addresses that contain it. */
  list(
    userId: string,
    options: { query: string; offset: number; limit: number },
  ): Promise<{ items: BioSubscriber[]; total: number }>;
  /** Removes one address from this page's list; nothing happens when it is not on it. */
  remove(userId: string, id: string): Promise<void>;
}
