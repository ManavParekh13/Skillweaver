// api/scripts/smoke.js
// End-to-end smoke test against a running API (local or live). Creates two throwaway users with
// random example.com emails, lists a skill, requests a swap, accepts it and completes it.
//
//   node scripts/smoke.js https://your-api.onrender.com
//
// The first request may take about a minute if a free Render service is asleep.
const base = (process.argv[2] || process.env.API_URL || 'http://localhost:5000').replace(/\/+$/, '');
const run = Math.random().toString(36).slice(2, 8);

async function call(method, path, { token, body, expect = 200, timeoutMs = 120000 } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  if (res.status !== expect) {
    throw new Error(`${method} ${path}: expected ${expect}, got ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  }
  console.log(`ok  ${method} ${path} -> ${res.status}`);
  return data;
}

async function newUser(name, profile) {
  const email = `smoke-${name}-${run}@example.com`;
  const password = `pw-${run}-${Math.random().toString(36).slice(2)}`;
  await call('POST', '/api/auth/register', { body: { username: `smoke-${name}-${run}`, email, password }, expect: 201 });
  const { token } = await call('POST', '/api/auth/login', { body: { email, password } });
  const me = await call('PUT', '/api/profile/me', { token, body: profile });
  return { token, id: me._id };
}

async function main() {
  console.log(`Smoke test against ${base}`);
  const health = await call('GET', '/api/health', { timeoutMs: 180000 });
  if (health.db !== 'ok') throw new Error(`health reports db=${health.db}`);

  const teacher = await newUser('teacher', {
    location: 'Mumbai',
    skillsToTeach: [{ skill: 'Guitar', level: 'Expert' }],
    skillsToLearn: ['Cooking'],
  });
  const learner = await newUser('learner', {
    location: 'Delhi',
    skillsToTeach: [{ skill: 'Cooking', level: 'Intermediate' }],
    skillsToLearn: ['Guitar'],
  });

  const listed = await call('GET', '/api/public/users');
  if (!listed.some((u) => u._id === teacher.id)) throw new Error('listed skill does not appear in /api/public/users');

  const matches = await call('GET', '/api/matches', { token: learner.token });
  if (!matches.some((u) => u._id === teacher.id)) throw new Error('teacher missing from learner matches');

  const swap = await call('POST', '/api/swaps', {
    token: learner.token,
    body: { providerId: teacher.id, skillRequested: 'Guitar', skillOffered: 'Cooking' },
    expect: 201,
  });
  await call('PUT', `/api/swaps/${swap._id}/accept`, { token: learner.token, expect: 403 });
  const accepted = await call('PUT', `/api/swaps/${swap._id}/accept`, { token: teacher.token });
  if (accepted.status !== 'accepted') throw new Error(`swap status is ${accepted.status}`);
  const done = await call('PUT', `/api/swaps/${swap._id}/complete`, { token: learner.token });
  if (done.status !== 'completed') throw new Error(`swap status is ${done.status}`);

  console.log(`\nSMOKE TEST PASSED (run ${run}; users smoke-*-${run} were created)`);
}

main().catch((err) => {
  console.error(`\nSMOKE TEST FAILED: ${err.message}`);
  process.exit(1);
});
