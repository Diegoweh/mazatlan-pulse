import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on admin requests.
 *
 * Server Components can read cookies but can't write them, so without this the
 * access token would expire and never renew. Here we hand the refreshed cookies
 * to both the forwarded request and the outgoing response.
 *
 * Scoped to /admin by the matcher — public pages are cacheable and must not be
 * made request-dependent by touching cookies.
 *
 * Also sends /M/<code> to /m/<code>. Magnet QRs encode an all-uppercase URL
 * (QR alphanumeric mode prints a coarser, more scannable code), but the route
 * is lowercase. This can't be a next.config redirect: those match paths
 * case-insensitively, so "/M/:code" also matches "/m/..." and loops forever.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/M" || pathname.startsWith("/M/")) {
    const url = request.nextUrl.clone();
    url.pathname = `/m${pathname.slice(2)}`;
    return NextResponse.redirect(url, 308);
  }
  // The matcher is case-insensitive too, so /m/... lands here: leave it alone.
  if (!pathname.startsWith("/admin")) return NextResponse.next();

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Do not remove: this call is what actually performs the refresh.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/M", "/M/:path*"],
};
