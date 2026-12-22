import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { chownSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Execute the shipped policy in an isolated PostgreSQL cluster, never Cloud.
const root = mkdtempSync(join(tmpdir(), 'account-approval-'));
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
  return command('psql', ['-X', '-h', root, '-p', '55433', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-c', query]);
}
const admin = 'c8ba1838-2f91-4b3c-9308-ec8a6009edde';
const memberId = '00000000-0000-0000-0000-000000000002';
const applicant = '00000000-0000-0000-0000-000000000003';
const band = '00000000-0000-0000-0000-000000000010';
function asUser(id: string, query: string) {
  return sql(`SET ROLE authenticated; SET request.jwt.claim.sub = '${id}'; ${query}`);
}
let started = false;
beforeAll(() => {
  command('initdb', ['-D', data, '-U', 'postgres', '-A', 'trust', '--no-locale']);
  command('pg_ctl', ['-D', data, '-l', join(root, 'server.log'), '-o', `-k ${root} -p 55433 -c listen_addresses=''`, '-w', 'start']);
  started = true;
  sql(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);
    CREATE TABLE public.bands(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text,created_by uuid,invite_code text DEFAULT 'test-code');
    CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,display_name text,band_id uuid REFERENCES public.bands(id));
    INSERT INTO auth.users VALUES ('${admin}','admin@test.invalid','{}'),('${memberId}','member@test.invalid','{}');
    INSERT INTO public.bands VALUES('${band}','Existing band','${admin}','test-code');
    INSERT INTO public.profiles VALUES('${admin}','Paul','${band}'),('${memberId}','Member','${band}');
    CREATE TABLE public.songs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),band_id uuid,duration_seconds integer,bpm integer);
    INSERT INTO public.songs(band_id,duration_seconds,bpm) VALUES('${band}',277,88);
    DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['votes','comments','chart_preferences','setlists','setlist_items'] LOOP EXECUTE format('CREATE TABLE public.%I(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), band_id uuid)',t); END LOOP; END $$;
    GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
    DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['bands','songs','votes','comments','chart_preferences','setlists','setlist_items'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t); EXECUTE format('CREATE POLICY fixture_access ON public.%I FOR ALL TO authenticated USING(true) WITH CHECK(true)',t); END LOOP; END $$;
  `);
  sql(readFileSync(join(process.cwd(),'drizzle/migrations/0012_account_admin_approval.sql'),'utf8'));
  sql(`CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();`);
},20000);
beforeEach(() => {
  sql(`DELETE FROM auth.users WHERE id='${applicant}'; INSERT INTO auth.users VALUES('${applicant}','new@test.invalid','{"display_name":"New member","role":"admin","status":"approved"}');`);
});
afterAll(() => {
  if(started) command('pg_ctl',['-D',data,'-m','immediate','-w','stop']);
  rmSync(root,{recursive:true,force:true});
});
describe('Administrator approval', () => {
  it('keeps existing members approved and all saved song timings unchanged', () => {
    expect(sql(`SELECT status FROM account_approvals WHERE user_id='${memberId}'`).trim()).toBe('approved');
    expect(asUser(memberId,'SELECT is_account_approved();').trim().split('\n').at(-1)).toBe('t');
    expect(sql('SELECT duration_seconds,bpm FROM songs').trim()).toBe('277|88');
  });
  it('creates new accounts pending, ignoring self-assigned roles and approval metadata', () => {
    expect(sql(`SELECT status FROM account_approvals WHERE user_id='${applicant}'`).trim()).toBe('pending');
    expect(sql(`SELECT count(*) FROM user_roles WHERE user_id='${applicant}'`).trim()).toBe('0');
  });
  it('denies pending accounts both band RPCs even with a valid invitation', () => {
    expect(() => asUser(applicant,`SELECT create_band('New band');`)).toThrow(/nog niet goedgekeurd/);
    expect(() => asUser(applicant,`SELECT join_band('test-code');`)).toThrow(/nog niet goedgekeurd/);
  });
  it('denies pending users direct band-table reads and writes', () => {
    expect(asUser(applicant,'SELECT count(*) FROM songs;').trim().split('\n').at(-1)).toBe('0');
    expect(() => asUser(applicant,`INSERT INTO songs(band_id) VALUES('${band}');`)).toThrow(/row-level security/);
  });
  it('does not let an ordinary member list or review applicants', () => {
    expect(() => asUser(memberId,'SELECT * FROM list_account_requests();')).toThrow(/Alleen de beheerder/);
    expect(() => asUser(memberId,`SELECT review_account('${applicant}','approved');`)).toThrow(/Alleen de beheerder/);
  });
  it('prevents applicants approving themselves or assigning admin privileges directly', () => {
    expect(() => asUser(applicant,`UPDATE account_approvals SET status='approved' WHERE user_id='${applicant}';`)).toThrow(/permission denied/);
    expect(() => asUser(applicant,`INSERT INTO user_roles(user_id,role) VALUES('${applicant}','admin');`)).toThrow(/permission denied/);
  });
  it('allows Paul to approve, without automatically joining his band', () => {
    expect(asUser(admin,'SELECT count(*) FROM list_account_requests();').trim().split('\n').at(-1)).toBe('1');
    asUser(admin,`SELECT review_account('${applicant}','approved');`);
    expect(sql(`SELECT status FROM account_approvals WHERE user_id='${applicant}'`).trim()).toBe('approved');
    expect(sql(`SELECT band_id IS NULL FROM profiles WHERE id='${applicant}'`).trim()).toBe('t');
    asUser(applicant,`SELECT join_band('test-code');`);
    expect(sql(`SELECT band_id FROM profiles WHERE id='${applicant}'`).trim()).toBe(band);
  });
  it('keeps rejected accounts blocked and prevents reviewing an already handled request', () => {
    asUser(admin,`SELECT review_account('${applicant}','rejected');`);
    expect(() => asUser(applicant,`SELECT join_band('test-code');`)).toThrow(/nog niet goedgekeurd/);
    expect(() => asUser(admin,`SELECT review_account('${applicant}','approved');`)).toThrow(/al beoordeeld/);
  });
});
