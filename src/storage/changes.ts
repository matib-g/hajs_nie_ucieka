import { z } from 'zod';
import {
  emptyHousehold,
  mutationSchema,
  type AnyEntity,
  type EntityType,
  type Household,
  type Mutation,
} from '../core/model';

/**
 * Data is a set of changes, never overwritten. Each change names the versions
 * of the entity it replaces (`parents`). When two computers edit the same
 * entity without seeing each other, both versions survive as a conflict.
 */
const headerSchema = z.object({
  changeId: z.string().min(1),
  parents: z.array(z.string()).max(100),
  at: z.iso.datetime(),
  device: z.string().min(1),
});

export type Change = z.infer<typeof headerSchema> & { mutation: Mutation };

export const changeSchema = headerSchema.extend({ mutation: mutationSchema });

export interface Version {
  changeId: string;
  at: string;
  device: string;
  /** Null when this side deleted the entity. */
  data: AnyEntity | null;
}

export interface Conflict {
  type: EntityType;
  id: string;
  versions: Version[];
}

const keyOf = (mutation: { type: EntityType; id: string }) => `${mutation.type}:${mutation.id}`;

/** Newest first; ties are broken by id so that every computer picks the same order. */
const newestFirst = (a: Change, b: Change) =>
  b.at.localeCompare(a.at) || b.changeId.localeCompare(a.changeId);

export class ChangeLog {
  private readonly changes = new Map<string, Change>();
  private readonly byEntity = new Map<string, Change[]>();
  private readonly replaced = new Set<string>();

  add(change: Change): void {
    if (this.changes.has(change.changeId)) return;
    this.changes.set(change.changeId, change);
    const key = keyOf(change.mutation);
    this.byEntity.set(key, [...(this.byEntity.get(key) ?? []), change]);
    for (const parent of change.parents) this.replaced.add(parent);
  }

  /** Changes that another log does not have yet. */
  missingFrom(other: ChangeLog): Change[] {
    return [...this.changes.values()].filter((change) => !other.changes.has(change.changeId));
  }

  /** Versions of an entity that no other change has replaced. */
  heads(type: EntityType, id: string): Change[] {
    const all = this.byEntity.get(keyOf({ type, id })) ?? [];
    return all.filter((change) => !this.replaced.has(change.changeId)).sort(newestFirst);
  }

  /** Until a conflict is resolved, the newest version that still has data is shown. */
  state(): { household: Household; conflicts: Conflict[] } {
    const household = emptyHousehold();
    const conflicts: Conflict[] = [];
    for (const [first] of this.byEntity.values()) {
      const { type, id } = first!.mutation;
      const heads = this.heads(type, id);
      const distinct = new Map(heads.map((head) => [JSON.stringify(head.mutation.data), head]));
      if (distinct.size > 1) {
        conflicts.push({
          type,
          id,
          versions: [...distinct.values()].sort(newestFirst).map(({ changeId, at, device, mutation }) => ({
            changeId,
            at,
            device,
            data: mutation.data,
          })),
        });
      }
      const shown = heads.find((head) => head.mutation.data !== null)?.mutation.data;
      if (shown) (household[type] as AnyEntity[]).push(shown);
    }
    return { household, conflicts };
  }
}
