export { auth as middleware } from "@/auth";

export const config = {
  matcher: ["/dashboard/:path*", "/company/:path*", "/api/company/:path*"],
};
