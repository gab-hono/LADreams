import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const ADMIN_USER = "agent";

// Comparaison en temps constant : la durée de la vérification ne révèle rien du mot de passe
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

// Protection de l'espace agent par authentification HTTP Basic (identifiant « agent »).
// Le webhook Stripe (/api/webhooks/stripe) n'est pas concerné : il est protégé par sa signature.
export function proxy(request: NextRequest) {
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedPassword) {
    return new NextResponse("Espace agent indisponible : ADMIN_PASSWORD n'est pas configuré.", { status: 503 });
  }

  const header = request.headers.get("authorization");
  if (header?.startsWith("Basic ")) {
    const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    const user = decoded.slice(0, separator);
    const password = decoded.slice(separator + 1);
    if (separator > 0 && user === ADMIN_USER && safeEqual(password, expectedPassword)) {
      return NextResponse.next();
    }
  }

  return new NextResponse("Authentification requise.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Espace agent L.A Dream Travel", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
