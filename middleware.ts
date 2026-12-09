export { auth as middleware } from "@/auth";

export const config = {
  matcher: ["/dashboard/:path*", "/company/:path*", "/compare/:path*", "/portfolio/:path*", "/settings/:path*", "/api/company/:path*", "/api/search"],
};
