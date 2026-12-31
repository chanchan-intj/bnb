// The try-it-out copy: every record is made up, nothing is sent anywhere, and edits last until the page is reloaded.
let data;
const day = 864e5, kstNow = () => new Date(Date.now() + 9 * 3600e3);
const key = n => new Date(kstNow().getTime() + n * day).toISOString().slice(0, 10);
const at = (n, hm) => new Date(`${key(n)}T${hm}:00+09:00`).toISOString();

async function make() {
  const d = await (await fetch('demo-data.json')).json();
  // The made-up records stay "recent" whenever the page is opened.
  const monday = -((kstNow().getUTCDay() + 6) % 7);
  for (const m of d.meetings) { m.date = key(monday + 7 * m.week); m.next_date = key(monday + 7 * (m.week + 1)); delete m.week; }
  for (const q of d.questions) { q.asked_on = key(-q.ago); if (q.answer) { q.answered_at = at(-q.ago + 1, '09:00'); q.applied_at = at(-q.ago + 1, '09:10'); } delete q.ago; }
  for (const t of d.tasks) {
    if (t.in != null) { t.run_at = at(t.in, '19:00'); delete t.in; }
    if (t.last_status) t.last_run_at = at(-1, '09:00');
  }
  for (const i of d.ideas) { i.day = key(-i.ago); i.created_at = at(-i.ago, '21:00'); delete i.ago; }
  d.synced_at = new Date().toISOString();
  return d;
}

export const configured = false;
export const store = {
  signedIn: async () => true, signIn: async () => {}, signUp: async () => {}, signOut: async () => {},
  load: async () => data ??= await make(),
  async save() {}, add: async (table, row) => ({ id: `new-${Date.now()}`, created_at: new Date().toISOString(), ...row }),
  picture: async p => p, onChange() {},
  async card(id) { const r = await fetch(`cards/${encodeURIComponent(id)}.html`); if (!r.ok) throw new Error('no card'); return r.text(); },
};
