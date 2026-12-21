import type { StartMiddleware } from '@solidjs/vite-plugin';
const submit: StartMiddleware = async (event, next) => {
  if (new URL(event.request.url).pathname !== '/api/submit') return next();
  if (event.request.method !== 'POST')
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const { requestScope } = await import('../../lib/flags.server');
  const body = await event.request.json();
  const scope = await requestScope(body.matching === true, event.request);
  try {
    // A server gate protects this code path even if the browser button is bypassed.
    // It is a rollout guard; real applications still authenticate and authorize users.
    await scope.requireFeature('enhanced-submit');
    return Response.json({ message: 'Enhanced submit branch ran on the server.' });
  } catch (error) {
    if (error instanceof Response) return error;
    throw error;
  } finally {
    scope.dispose();
  }
};
export default submit;
