import { pagePermission, firstAllowed } from "@/lib/permissions";
import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import {
  ADMIN_PREFIX,
  AUTH_REQUIRED_PREFIXES,
  STAFF_PREFIX,
  isAdmin,
  isStaff,
  CUSTOMER_ONLY_PREFIXES,
} from "@/lib/roles";
import type { Role } from "@/types/database";
import { checkSession, sessionReturnTo } from "@/lib/session";
import { USE_MOCKS } from "@/lib/mock-staff-data";

const rawSecret = process.env.JWT_SECRET;
if (!rawSecret || rawSecret === "change_this_secret" || (process.env.NODE_ENV !== "test" && rawSecret.length < 32)) {
  throw new Error(
    "JWT_SECRET must be set to a strong non-default secret (at least 32 characters) matching the Express backend.",
  );
}
const secret = new TextEncoder().encode(rawSecret);

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-session-return-to", request.nextUrl.pathname + request.nextUrl.search);

  const isServerAction = request.method === "POST" && request.headers.has("next-action");
  const redirectTo = (url: URL) =>
    isServerAction
      ? new NextResponse(null, {
          status: 200,
          headers: {
            "content-type": "text/plain",
            "x-action-redirect": `${url.pathname}${url.search};replace`,
          },
        })
      : NextResponse.redirect(url);

  const path = request.nextUrl.pathname;
  const wantsAdmin = path.startsWith(ADMIN_PREFIX);
  const wantsStaff = path.startsWith(STAFF_PREFIX);
  const wantsCustomerArea =
    path === "/" ||
    CUSTOMER_ONLY_PREFIXES.some((prefix) => path.startsWith(prefix));
  const requiresAuth =
    wantsAdmin ||
    wantsStaff ||
    AUTH_REQUIRED_PREFIXES.some((prefix) => path.startsWith(prefix));

  const token = request.cookies.get("token")?.value ?? null;

  let role: Role | null = null;
  let permissions: string[] = [];
  const isActive = true;

  let rejected = false;
  if (token && path !== "/session-unavailable") {
    try { await jwtVerify(token, secret, { algorithms: ["HS256"] }); }
    catch { rejected = true; }
    if (!rejected && (requiresAuth || wantsCustomerArea || path === "/login" || path === "/signup")) {
      const session = await checkSession(token);
      if (session.status === "unavailable") {
        const url = request.nextUrl.clone();
        url.pathname = "/session-unavailable";
        url.search = "";
        url.searchParams.set("next", sessionReturnTo(path + request.nextUrl.search));
        return redirectTo(url);
      }
      if (session.status === "authenticated") {
        role = session.account.role;
        permissions = session.account.permissions;
      } else rejected = true;
    }
  }
  const finish = (response: NextResponse) => {
    if (rejected) response.cookies.delete("token");
    return response;
  };
  if (rejected) {
    const cookie = (requestHeaders.get("cookie") ?? "").split(";").filter(part => part.trim().split("=")[0] !== "token").join(";");
    requestHeaders.set("cookie", cookie);
  }
  if (role && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = role === "customer" ? "/" : firstAllowed(role, permissions);
    url.search = "";
    return redirectTo(url);
  }

  const access = role ? { role, isActive } : null;

  // Frontend-first preview: the staff workspace renders from mock data with
  // no backend running, so its routes skip the auth gate while USE_MOCKS is on.
  if (USE_MOCKS && wantsStaff) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (requiresAuth && !role) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path + request.nextUrl.search);
    return finish(redirectTo(url));
  }

  if (wantsCustomerArea && isStaff(access)) {
    const url = request.nextUrl.clone();
    url.pathname = firstAllowed(role!, permissions);
    url.search = "";
    return redirectTo(url);
  }

  if (wantsAdmin && !isAdmin(access)) {
    const url = request.nextUrl.clone();
    url.pathname = isStaff(access) ? STAFF_PREFIX : "/";
    url.searchParams.set("denied", "admin");
    return redirectTo(url);
  }

  if (wantsStaff && isAdmin(access)) {
    const url = request.nextUrl.clone();
    url.pathname = path.startsWith("/staff/pos/receipt/") ? "/admin/orders/" + path.split("/").pop() + "/receipt" : firstAllowed(role!, permissions);
    url.search = "";
    return redirectTo(url);
  }

  if (wantsStaff && !isStaff(access)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.set("denied", "staff");
    return redirectTo(url);
  }

  if (role && (wantsAdmin || wantsStaff) && !path.startsWith("/staff/pos/receipt") && pagePermission(path, request.nextUrl.searchParams.get("view") || "").some(key => !key.split("|").some(option => permissions.includes(option)))) {
    const url = request.nextUrl.clone();
    url.pathname = firstAllowed(role, permissions);
    url.search = "";
    return redirectTo(url);
  }
  return finish(NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
