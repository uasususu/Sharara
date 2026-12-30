// Starts the photo and selfie checker on GitHub right after an upload.
// Only signed-in people can call it. The GitHub token stays in the function's secrets.
const REPO = 'uasususu/Sharara';
const cors = {
  'Access-Control-Allow-Origin': 'https://uasususu.github.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number) => new Response(null, { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405);
  const who = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/user', {
    headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY')!, Authorization: req.headers.get('Authorization') ?? '' },
  });
  if (!who.ok) return reply(401);
  const token = Deno.env.get('GITHUB_DISPATCH_TOKEN');
  if (!token) return reply(503);
  // GitHub keeps at most one run waiting behind the running one, so repeated calls do not pile up
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/verify.yml/dispatches`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'sharara-check-now' },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (!r.ok) console.log('GitHub answered', r.status);
  return reply(r.ok ? 204 : 502);
});
