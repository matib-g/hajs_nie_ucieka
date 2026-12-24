import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { savedOn } from '../src/core/goals';
import type { Mutation, Person } from '../src/core/model';
import { DamagedVaultError, hasRecoveryKey, hasVault, Repository } from '../src/storage/repository';
import { WrongPasswordError, WrongRecoveryKeyError } from '../src/storage/crypto';
import { goal, goalEntry, pln } from './helpers';

const PASSWORD = 'zażółć gęślą jaźń';
let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'hajs-'));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

const person = (id: string, name: string): Mutation => ({ type: 'person', id, data: { id, name } });
const names = (people: Person[]) => people.map((item) => item.name).sort();

async function twoComputers() {
  const { repository: mac, recoveryKey } = await Repository.create(folder, 'mac', PASSWORD);
  await mac.save([person('1', 'Anna')]);
  const laptop = await Repository.unlock(folder, 'laptop', PASSWORD);
  return { mac, laptop, recoveryKey };
}

it('keeps deposits that two computers made to one goal', async () => {
  const { mac, laptop } = await twoComputers();
  const trip = goal();
  await mac.save([{ type: 'goal', id: trip.id, data: trip }]);
  await laptop.reload();
  for (const [computer, amount] of [[mac, 600], [laptop, 250]] as const) {
    const entry = goalEntry('2026-12-05', amount);
    await computer.save([{ type: 'goalEntry', id: entry.id, data: entry }]);
  }
  const { household, conflicts } = await mac.reload();
  expect(savedOn(household, trip, '2026-12-24')).toBe(pln(850));
  expect(conflicts).toEqual([]);
});

describe('encryption', () => {
  it('opens only with the right password', async () => {
    await twoComputers();
    expect(await hasVault(folder)).toBe(true);
    await expect(Repository.unlock(folder, 'x', 'wrong')).rejects.toBeInstanceOf(WrongPasswordError);
    const decomposed = await Repository.unlock(folder, 'x', PASSWORD.normalize('NFD'));
    expect(names(decomposed.state().household.person)).toEqual(['Anna']);
  });

  it('leaves no readable data on disk', async () => {
    await twoComputers();
    const content = await readFile(join(folder, 'changes/mac/00000001.json'), 'utf8');
    expect(content).not.toContain('Anna');
    expect(content).not.toContain('person');
  });

  it('never replaces an existing vault', async () => {
    await twoComputers();
    await expect(Repository.create(folder, 'x', 'other')).rejects.toThrow('EEXIST');
  });

  it('reports a damaged vault separately from a wrong password', async () => {
    await writeFile(join(folder, 'vault.json'), '{"format":');
    await expect(Repository.unlock(folder, 'x', PASSWORD)).rejects.toBeInstanceOf(DamagedVaultError);
  });
});

describe('recovery key', () => {
  it('sets a new password and keeps all data', async () => {
    const { laptop, recoveryKey } = await twoComputers();
    const recovered = await Repository.recover(folder, 'mac', recoveryKey.toLowerCase().replaceAll('-', ' '), 'nowe wspólne hasło');
    expect(names(recovered.state().household.person)).toEqual(['Anna']);
    await expect(Repository.unlock(folder, 'x', PASSWORD)).rejects.toBeInstanceOf(WrongPasswordError);

    // A computer that was open the whole time still shares changes.
    await laptop.save([person('2', 'Piotr')]);
    const again = await Repository.unlock(folder, 'x', 'nowe wspólne hasło');
    expect(names(again.state().household.person)).toEqual(['Anna', 'Piotr']);
    await expect(Repository.recover(folder, 'x', recoveryKey, PASSWORD)).resolves.toBeDefined();
  });

  it('rejects another key and leaves the vault as it was', async () => {
    const { recoveryKey } = await twoComputers();
    const before = await readFile(join(folder, 'vault.json'), 'utf8');
    const other = (recoveryKey.startsWith('0') ? '1' : '0') + recoveryKey.slice(1);
    for (const key of [other, '', PASSWORD]) {
      await expect(Repository.recover(folder, 'x', key, 'nowe wspólne hasło')).rejects.toBeInstanceOf(WrongRecoveryKeyError);
    }
    expect(await readFile(join(folder, 'vault.json'), 'utf8')).toBe(before);
  });

  it('can be replaced, but only with the password', async () => {
    const { mac, recoveryKey } = await twoComputers();
    await expect(mac.newRecoveryKey('wrong')).rejects.toBeInstanceOf(WrongPasswordError);
    const next = await mac.newRecoveryKey(PASSWORD);
    await expect(Repository.recover(folder, 'x', recoveryKey, PASSWORD)).rejects.toBeInstanceOf(WrongRecoveryKeyError);
    await expect(Repository.recover(folder, 'x', next, PASSWORD)).resolves.toBeDefined();
  });

  it('can be added to a household created without one', async () => {
    const { mac, recoveryKey } = await twoComputers();
    const path = join(folder, 'vault.json');
    const { recovery: _, ...old } = JSON.parse(await readFile(path, 'utf8'));
    await writeFile(path, JSON.stringify(old));
    expect(await hasRecoveryKey(folder)).toBe(false);
    await expect(Repository.unlock(folder, 'x', PASSWORD)).resolves.toBeDefined();
    await expect(Repository.recover(folder, 'x', recoveryKey, PASSWORD)).rejects.toBeInstanceOf(WrongRecoveryKeyError);
    await mac.newRecoveryKey(PASSWORD);
    expect(await hasRecoveryKey(folder)).toBe(true);
  });

  it('is never written to the folder', async () => {
    const { recoveryKey } = await twoComputers();
    expect(await readFile(join(folder, 'vault.json'), 'utf8')).not.toContain(recoveryKey);
    expect((await readdir(folder)).sort()).toEqual(['changes', 'vault.json']);
  });
});

describe('two computers', () => {
  it('merges changes to different entries without losing any', async () => {
    const { mac, laptop } = await twoComputers();
    await Promise.all([mac.save([person('2', 'Piotr')]), laptop.save([person('3', 'Zosia')])]);
    for (const state of [await mac.reload(), await laptop.reload()]) {
      expect(names(state.household.person)).toEqual(['Anna', 'Piotr', 'Zosia']);
      expect(state.conflicts).toEqual([]);
    }
  });

  it('reports both versions of the same entry and lets the user pick', async () => {
    const { mac, laptop } = await twoComputers();
    await mac.save([person('1', 'Ania')]);
    await laptop.save([person('1', 'Hania')]);
    const [first, second] = [await mac.reload(), await laptop.reload()];
    expect(first.conflicts).toEqual(second.conflicts);
    expect(first.household).toEqual(second.household);
    const versions = first.conflicts[0]!.versions;
    expect(versions.map((version) => (version.data as Person).name).sort()).toEqual(['Ania', 'Hania']);

    const chosen = versions.find((version) => (version.data as Person).name === 'Ania')!;
    await mac.resolve('person', '1', chosen.changeId);
    const resolved = await laptop.reload();
    expect(resolved.conflicts).toEqual([]);
    expect(names(resolved.household.person)).toEqual(['Ania']);
  });

  it('keeps an edited entry visible when the other computer deleted it', async () => {
    const { mac, laptop } = await twoComputers();
    await mac.save([{ type: 'person', id: '1', data: null }]);
    await laptop.save([person('1', 'Ania')]);
    const state = await mac.reload();
    expect(names(state.household.person)).toEqual(['Ania']);
    expect(state.conflicts[0]!.versions).toHaveLength(2);
  });

  it('does not ask when both computers saved the same thing', async () => {
    const { mac, laptop } = await twoComputers();
    await mac.save([person('1', 'Ania')]);
    await laptop.save([person('1', 'Ania')]);
    expect((await mac.reload()).conflicts).toEqual([]);
  });

  it('merges files that arrive in the wrong order', async () => {
    const { mac } = await twoComputers();
    await mac.save([person('1', 'Ania')]);
    const partial = await mkdtemp(join(tmpdir(), 'hajs-'));
    await cp(folder, partial, { recursive: true });
    await rm(join(partial, 'changes/mac/00000001.json'));
    const other = await Repository.unlock(partial, 'other', PASSWORD);
    await cp(join(folder, 'changes/mac/00000001.json'), join(partial, 'changes/mac/00000001.json'));
    const state = await other.reload();
    expect(names(state.household.person)).toEqual(['Ania']);
    expect(state.conflicts).toEqual([]);
    await rm(partial, { recursive: true });
  });
});

describe('damaged files', () => {
  it('names the unreadable file, loads the rest and recovers when it is fixed', async () => {
    const { mac, laptop } = await twoComputers();
    await mac.save([person('2', 'Piotr')]);
    const path = join(folder, 'changes/mac/00000002.json');
    const good = await readFile(path, 'utf8');
    await writeFile(path, good.slice(0, 40));
    const broken = await laptop.reload();
    expect(broken.unreadable).toEqual(['mac/00000002.json']);
    expect(names(broken.household.person)).toEqual(['Anna']);

    await writeFile(path, good);
    const fixed = await laptop.reload();
    expect(fixed.unreadable).toEqual([]);
    expect(names(fixed.household.person)).toEqual(['Anna', 'Piotr']);
  });

  it('rejects a file moved to another place', async () => {
    const { laptop } = await twoComputers();
    await cp(join(folder, 'changes/mac/00000001.json'), join(folder, 'changes/mac/00000009.json'));
    expect((await laptop.reload()).unreadable).toEqual(['mac/00000009.json']);
  });
});

it('survives a restart and numbers files in order', async () => {
  const { mac } = await twoComputers();
  await Promise.all([mac.save([person('2', 'Piotr')]), mac.save([person('3', 'Zosia')])]);
  const again = await Repository.unlock(folder, 'mac', PASSWORD);
  await again.save([{ type: 'person', id: '3', data: null }]);
  expect(names(again.state().household.person)).toEqual(['Anna', 'Piotr']);
  expect(await readdir(join(folder, 'changes/mac'))).toEqual(
    [1, 2, 3, 4].map((number) => `0000000${number}.json`),
  );
});

it('refuses invalid data', async () => {
  const { mac } = await twoComputers();
  await expect(mac.save([person('4', '  ')])).rejects.toThrow('Invalid person');
  await expect(mac.save([person('4', 'Ola')])).resolves.toBeDefined();
});
