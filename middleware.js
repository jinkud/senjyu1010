// 限定公開：ID とパスワードを知っている人だけが見られるようにする（Vercel Routing Middleware）
// Vercel の環境変数 SITE_LOCK を off にすると一般公開に戻ります。
export const config = { matcher: '/:path*' };

export default function middleware(request) {
  if ((process.env.SITE_LOCK || 'on') === 'off') return;
  const user = process.env.SITE_USER || '';
  const pass = process.env.SITE_PASS || '';
  const auth = request.headers.get('authorization') || '';
  const [scheme, encoded] = auth.split(' ');
  if (user && pass && scheme === 'Basic' && encoded) {
    try {
      const decoded = atob(encoded);
      const i = decoded.indexOf(':');
      if (decoded.slice(0, i) === user && decoded.slice(i + 1) === pass) return;
    } catch (e) { /* fall through */ }
  }
  return new Response('SENJYU：このサイトは現在、限定公開中です。', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="SENJYU", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
