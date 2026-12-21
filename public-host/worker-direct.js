import portal from '../hosted/dist/server/index.js';

export default {
  async fetch(request, env) {
    if (env.MIGRATION_ACCESS && request.headers.get('X-Coding-Lab-Check') !== env.MIGRATION_ACCESS) {
      return new Response('Not found', {status:404, headers:{'Cache-Control':'no-store'}});
    }
    const response = await portal.fetch(request,env);
    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options','nosniff');
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }
};

