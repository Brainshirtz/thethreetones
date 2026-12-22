import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { chownSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Execute the shipped policy in an isolated PostgreSQL cluster, never Cloud.
const root = mkdtempSync(join(tmpdir(), 'votes-rls-'));
const data = join(root, 'data');
const asRoot = process.getuid?.() === 0;
if (asRoot) chownSync(root, 65534, 65534);
function command(binary: string, args: string[]) {
  // Resolve Nix symlinks so PostgreSQL finds its bundled extension libraries.
  const executable = realpathSync(execFileSync('which', [binary], { encoding: 'utf8' }).trim());
  return execFileSync(asRoot ? 'runuser' : executable, asRoot ? ['-u', 'nobody', '--', executable, ...args] : args, {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
}
function sql(query: string) {
  return command('psql', ['-X', '-h', root, '-p', '55432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-c', query]);
}
const user = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';
const band = '00000000-0000-0000-0000-000000000010';
const song = '00000000-0000-0000-0000-000000000100';
const sameBandSong = '00000000-0000-0000-0000-000000000101';
const outsideSong = '00000000-0000-0000-0000-000000000200';
function member(query: string) {
  return sql(`SET ROLE authenticated; SET request.jwt.claim.sub = '${user}'; SET test.band_id = '${band}'; ${query}`);
}
let started = false;
beforeAll(() => {
  command('initdb', ['-D', data, '-U', 'postgres', '-A', 'trust', '--no-locale']);
  command('pg_ctl', ['-D', data, '-l', join(root, 'server.log'), '-o', `-k ${root} -p 55432 -c listen_addresses=''`, '-w', 'start']);
  started = true;
  sql(`
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT current_setting('request.jwt.claim.sub', true)::uuid
    $$;
    CREATE FUNCTION public.my_band_id() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT current_setting('test.band_id', true)::uuid
    $$;
    CREATE TABLE public.songs (id uuid PRIMARY KEY, band_id uuid NOT NULL);
    CREATE TABLE public.votes (song_id uuid REFERENCES songs(id), user_id uuid, value smallint, PRIMARY KEY(song_id, user_id));
    GRANT USAGE ON SCHEMA auth TO authenticated;
    GRANT SELECT ON public.songs TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.votes TO authenticated;
    ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "band songs read" ON public.songs FOR SELECT TO authenticated USING (band_id = public.my_band_id());
    CREATE POLICY "band votes read" ON public.votes FOR SELECT TO authenticated USING (
      EXISTS (SELECT 1 FROM public.songs s WHERE s.id = votes.song_id AND s.band_id = public.my_band_id())
    );
    CREATE POLICY "own votes insert" ON public.votes FOR INSERT TO authenticated WITH CHECK (
      user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.songs s WHERE s.id = votes.song_id AND s.band_id = public.my_band_id())
    );
    CREATE POLICY "own votes update" ON public.votes FOR UPDATE TO authenticated USING (user_id = auth.uid());
    INSERT INTO public.songs VALUES ('${song}', '${band}'), ('${sameBandSong}', '${band}'), ('${outsideSong}', '00000000-0000-0000-0000-000000000020');
  `);
  sql(readFileSync(join(process.cwd(), 'drizzle/migrations/0011_votes_update_band_scope.sql'), 'utf8'));
}, 20000);
beforeEach(() => {
  sql(`DELETE FROM public.votes WHERE song_id IS NOT NULL; INSERT INTO public.votes VALUES ('${song}', '${user}', 1), ('${song}', '${other}', 1);`);
});
afterAll(() => {
  if (started) command('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']);
  rmSync(root, { recursive: true, force: true });
});

describe('Band-scoped vote updates', () => {
  it.each([-1, 0, 1])('allows an owner to change their own-band vote to %s through upsert', (value) => {
    member(`INSERT INTO public.votes VALUES ('${song}', '${user}', ${value}) ON CONFLICT (song_id, user_id) DO UPDATE SET value = EXCLUDED.value;`);
    expect(sql(`SELECT value FROM public.votes WHERE song_id = '${song}' AND user_id = '${user}'`).trim()).toBe(String(value));
  });
  it('rejects moving a vote to another band and preserves the original', () => {
    expect(() => member(`UPDATE public.votes SET song_id = '${outsideSong}' WHERE song_id = '${song}' AND user_id = '${user}';`)).toThrow(/row-level security/);
    expect(sql(`SELECT song_id FROM public.votes WHERE user_id = '${user}'`).trim()).toBe(song);
  });
  it('cannot modify another member’s vote', () => {
    member(`UPDATE public.votes SET value = -1 WHERE user_id = '${other}';`);
    expect(sql(`SELECT value FROM public.votes WHERE user_id = '${other}'`).trim()).toBe('1');
  });
  it('rejects changing the owner of a vote', () => {
    expect(() => member(`UPDATE public.votes SET user_id = '00000000-0000-0000-0000-000000000003' WHERE user_id = '${user}';`)).toThrow(/row-level security/);
  });
  it('permits moving an owned vote between songs in the same band', () => {
    member(`UPDATE public.votes SET song_id = '${sameBandSong}' WHERE user_id = '${user}';`);
    expect(sql(`SELECT song_id FROM public.votes WHERE user_id = '${user}'`).trim()).toBe(sameBandSong);
  });
});