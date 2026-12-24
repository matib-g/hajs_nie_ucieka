import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { savedOn } from '../src/core/goals';
import type { Mutation, Person } from '../src/core/model';
import { parseRecoveryKey } from '../src/core/recoveryKey';
import { DamagedVaultError, hasRecoveryKey, hasVault, isWithoutPassword, OtherHouseholdError, Repository, SameFolderError } from '../src/storage/repository';
import { PasswordSetError, WrongPasswordError, WrongRecoveryKeyError } from '../src/storage/crypto';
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
    const { recovery: _, recoveryCopy: __, ...old } = JSON.parse(await readFile(path, 'utf8'));
    await writeFile(path, JSON.stringify(old));
    expect(await hasRecoveryKey(folder)).toBe(false);
    await expect(Repository.unlock(folder, 'x', PASSWORD)).resolves.toBeDefined();
    await expect(Repository.recover(folder, 'x', recoveryKey, PASSWORD)).rejects.toBeInstanceOf(WrongRecoveryKeyError);
    await mac.newRecoveryKey(PASSWORD);
    expect(await hasRecoveryKey(folder)).toBe(true);
  });

  it('can be read again by every computer that opened the wallet', async () => {
    const { mac, laptop, recoveryKey } = await twoComputers();
    expect(await laptop.recoveryKey()).toBe(recoveryKey);
    const next = await mac.newRecoveryKey(PASSWORD);
    expect(await laptop.recoveryKey()).toBe(next);
  });

  it('is unknown to a wallet from an older version until it is used or replaced', async () => {
    const { mac, recoveryKey } = await twoComputers();
    const path = join(folder, 'vault.json');
    const forgetCopy = async () => {
      const { recoveryCopy: _, ...old } = JSON.parse(await readFile(path, 'utf8'));
      await writeFile(path, JSON.stringify(old));
    };
    await forgetCopy();
    expect(await hasRecoveryKey(folder)).toBe(true);
    expect(await mac.recoveryKey()).toBeNull();
    const recovered = await Repository.recover(folder, 'x', recoveryKey, PASSWORD);
    expect(await recovered.recoveryKey()).toBe(recoveryKey);
    await forgetCopy();
    const next = await mac.newRecoveryKey(PASSWORD);
    expect(await mac.recoveryKey()).toBe(next);
  });

  it('is not shown when it would not open the wallet', async () => {
    const { mac } = await twoComputers();
    const path = join(folder, 'vault.json');
    const { recoveryCopy } = JSON.parse(await readFile(path, 'utf8'));
    await mac.newRecoveryKey(PASSWORD);
    await writeFile(path, JSON.stringify({ ...JSON.parse(await readFile(path, 'utf8')), recoveryCopy }));
    expect(await mac.recoveryKey()).toBeNull();
  });

  it('is never readable in the folder', async () => {
    const { recoveryKey } = await twoComputers();
    const text = await readFile(join(folder, 'vault.json'), 'utf8');
    expect(text).not.toContain(recoveryKey);
    expect(text).not.toContain(Buffer.from(parseRecoveryKey(recoveryKey)!).toString('base64'));
    expect((await readdir(folder)).sort()).toEqual(['changes', 'vault.json']);
  });
});

describe('a wallet without a password', () => {
  async function unprotected() {
    const { repository: mac, recoveryKey } = await Repository.create(folder, 'mac', null);
    expect(recoveryKey).toBeNull();
    await mac.save([person('1', 'Anna')]);
    return { mac, laptop: await Repository.unlock(folder, 'laptop', null) };
  }

  it('opens on every computer and has no recovery key', async () => {
    const { laptop } = await unprotected();
    expect(names(laptop.state().household.person)).toEqual(['Anna']);
    expect(await isWithoutPassword(folder)).toBe(true);
    expect(await hasRecoveryKey(folder)).toBe(false);
    expect(await laptop.recoveryKey()).toBeNull();
    await expect(laptop.newRecoveryKey(PASSWORD)).rejects.toThrow();
  });

  it('can get a password later, while another computer has it open', async () => {
    const { mac, laptop } = await unprotected();
    const recoveryKey = await mac.setPassword(PASSWORD);
    expect(await isWithoutPassword(folder)).toBe(false);
    expect(await readFile(join(folder, 'vault.json'), 'utf8')).not.toContain('unprotectedKey');
    await expect(Repository.unlock(folder, 'x', null)).rejects.toBeInstanceOf(PasswordSetError);
    await expect(Repository.unlock(folder, 'x', 'wrong')).rejects.toBeInstanceOf(WrongPasswordError);

    await laptop.save([person('2', 'Piotr')]);
    await expect(laptop.setPassword('inne wspólne hasło')).rejects.toBeInstanceOf(PasswordSetError);
    expect(await laptop.recoveryKey()).toBe(recoveryKey);
    const again = await Repository.unlock(folder, 'x', PASSWORD);
    expect(names(again.state().household.person)).toEqual(['Anna', 'Piotr']);
    await expect(Repository.recover(folder, 'x', recoveryKey, 'nowe wspólne hasło')).resolves.toBeDefined();
  });

  it('is reported as damaged when its key is cut short', async () => {
    await unprotected();
    const path = join(folder, 'vault.json');
    await writeFile(path, JSON.stringify({ ...JSON.parse(await readFile(path, 'utf8')), unprotectedKey: 'AAAA' }));
    await expect(Repository.unlock(folder, 'x', null)).rejects.toBeInstanceOf(DamagedVaultError);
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

describe('moving to another folder', () => {
  let drive: string;
  beforeEach(async () => {
    drive = await mkdtemp(join(tmpdir(), 'hajs-drive-'));
  });
  afterEach(() => rm(drive, { recursive: true, force: true }));

  const people = async (repository: Repository) => names((await repository.reload()).household.person);

  it('follows the example from the specification', async () => {
    const { repository: local, recoveryKey } = await Repository.create(folder, 'mac', PASSWORD);
    await local.save([person('1', 'Anna')]);
    const { repository: shared, joined } = await local.copyTo(drive);
    await local.markMoved('drive', drive);
    expect(joined).toBe(false);
    const laptop = await Repository.unlock(drive, 'laptop', PASSWORD);
    await laptop.save([person('2', 'Piotr')]);
    expect(await people(shared)).toEqual(['Anna', 'Piotr']);

    // The old folder is joined with the shared one on the way back.
    const back = await shared.copyTo(folder);
    await shared.markMoved('computer', folder);
    expect(back.joined).toBe(true);
    expect(back.repository.state().moves).toEqual([]);
    await back.repository.save([person('3', 'Zosia')]);
    expect(await people(laptop)).toEqual(['Anna', 'Piotr']);
    expect(laptop.state().moves).toMatchObject([{ device: 'mac', to: 'computer' }]);
    await laptop.save([person('4', 'Ola')]);
    expect(await people(back.repository)).toEqual(['Anna', 'Piotr', 'Zosia']);

    const again = await back.repository.copyTo(drive);
    expect(await people(again.repository)).toEqual(['Anna', 'Ola', 'Piotr', 'Zosia']);
    expect(await people(laptop)).toEqual(['Anna', 'Ola', 'Piotr', 'Zosia']);
    expect(laptop.state()).toMatchObject({ moves: [], conflicts: [], unreadable: [] });
    await expect(Repository.recover(drive, 'x', recoveryKey, 'nowe wspólne hasło')).resolves.toBeDefined();
  });

  it('leaves the old folder untouched and copies files as they are', async () => {
    const { mac } = await twoComputers();
    const damaged = join(folder, 'changes/laptop/00000001.json');
    await mkdir(join(folder, 'changes/laptop'));
    await writeFile(damaged, 'uszkodzony');
    const vault = await readFile(join(folder, 'vault.json'), 'utf8');
    // For example a vault with fields that this version does not know.
    const newer = JSON.stringify({ ...JSON.parse(vault), hint: 'nowe pole' });
    await writeFile(join(folder, 'vault.json'), newer);
    const { repository } = await mac.copyTo(drive);
    expect(repository.state().unreadable).toEqual(['laptop/00000001.json']);
    for (const path of ['vault.json', 'changes/mac/00000001.json', 'changes/laptop/00000001.json']) {
      expect(await readFile(join(drive, path), 'utf8')).toBe(await readFile(join(folder, path), 'utf8'));
    }
    expect(await people(mac)).toEqual(['Anna']);
  });

  it('keeps both files when one computer used the same number in two folders', async () => {
    const { mac } = await twoComputers();
    const { repository: moved } = await mac.copyTo(drive);
    await mac.save([person('2', 'Piotr'), person('1', 'Ania')]);
    await moved.save([person('3', 'Zosia'), person('1', 'Hania')]);
    const { repository } = await mac.copyTo(drive);
    const { household, conflicts } = repository.state();
    expect(household.person).toHaveLength(3);
    expect(conflicts.map(({ id, versions }) => [id, versions.length])).toEqual([['1', 2]]);
  });

  it('joins folders after the password changed in one of them', async () => {
    const { mac, recoveryKey } = await twoComputers();
    await mac.copyTo(drive);
    await Repository.recover(drive, 'laptop', recoveryKey, 'nowe wspólne hasło');
    await mac.save([person('2', 'Piotr')]);
    expect((await mac.copyTo(drive)).joined).toBe(true);
    expect(await people(await Repository.unlock(drive, 'x', 'nowe wspólne hasło'))).toEqual(['Anna', 'Piotr']);
  });

  it('makes its own directory among other files', async () => {
    const { mac } = await twoComputers();
    await writeFile(join(drive, 'zdjęcie.jpg'), '');
    const first = await mac.copyTo(drive);
    expect(basename(first.folder)).toBe('Hajs nie ucieka');
    expect((await readdir(drive)).sort()).toEqual(['Hajs nie ucieka', 'zdjęcie.jpg']);
    const second = await mac.copyTo(drive);
    expect(second).toMatchObject({ folder: first.folder, joined: true });
    await expect(second.repository.copyTo(drive)).rejects.toBeInstanceOf(SameFolderError);
  });

  it('keeps a wallet without a password readable by the other computers', async () => {
    const { repository: mac } = await Repository.create(folder, 'mac', null);
    await mac.save([person('1', 'Anna')]);
    const { repository: moved } = await mac.copyTo(drive);
    expect(await isWithoutPassword(drive)).toBe(true);
    expect(await people(await Repository.unlock(drive, 'laptop', null))).toEqual(['Anna']);

    // A password set in one folder leaves the other one open.
    await mac.setPassword(PASSWORD);
    await moved.save([person('2', 'Piotr')]);
    const back = await mac.copyTo(drive);
    expect(back.joined).toBe(true);
    expect(await isWithoutPassword(drive)).toBe(true);
    expect(await people(back.repository)).toEqual(['Anna', 'Piotr']);
  });

  it('refuses the current folder, its insides and another household', async () => {
    const { mac } = await twoComputers();
    await expect(mac.copyTo(folder)).rejects.toBeInstanceOf(SameFolderError);
    await expect(mac.copyTo(join(folder, 'changes'))).rejects.toBeInstanceOf(SameFolderError);
    const { repository: other } = await Repository.create(drive, 'mac', PASSWORD);
    await expect(mac.copyTo(drive)).rejects.toBeInstanceOf(OtherHouseholdError);
    await other.save([person('9', 'Ktoś inny')]);
    await expect(mac.copyTo(drive)).rejects.toBeInstanceOf(OtherHouseholdError);
    // Without its vault, which Google Drive may still be downloading.
    await rm(join(drive, 'vault.json'));
    await expect(mac.copyTo(drive)).rejects.toBeInstanceOf(OtherHouseholdError);
    expect(await readdir(join(drive, 'changes/mac'))).toEqual(['00000001.json']);
  });

  it('finishes a move that was interrupted', async () => {
    const { mac } = await twoComputers();
    await mac.save([person('2', 'Piotr')]);
    // A directory cannot be read as a file, just like a file that is not downloaded yet.
    const blocked = join(folder, 'changes/mac/00000003.json');
    await mkdir(blocked);
    await expect(mac.copyTo(drive)).rejects.toThrow('EISDIR');
    expect(await hasVault(drive)).toBe(false);
    await rm(blocked, { recursive: true });
    const { repository, joined } = await mac.copyTo(drive);
    expect(joined).toBe(false);
    expect(await people(repository)).toEqual(['Anna', 'Piotr']);
    expect((await readdir(join(drive, 'changes/mac'))).sort()).toEqual(['00000001.json', '00000002.json']);
  });

  it('tells the others who left until that computer comes back', async () => {
    const { mac, laptop } = await twoComputers();
    await mac.markMoved('drive', join(drive, 'Rodzina'));
    expect((await laptop.reload()).moves).toMatchObject([{ device: 'mac', to: 'drive', folder: 'Rodzina' }]);
    const note = await readFile(join(folder, 'changes/mac/moved.json'), 'utf8');
    expect(note).not.toContain('Rodzina');
    expect((await mac.stay()).moves).toEqual([]);
    expect((await laptop.reload()).moves).toEqual([]);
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
