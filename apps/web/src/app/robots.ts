import type { MetadataRoute } from "next";

// Only indexable, public-facing pages belong here. Utility routes (host,
// play, reports, join, dashboard) are noindexed in their segment layouts.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/host/", "/play/", "/reports/", "/quizzes/"],
      },
    ],
    sitemap: "https://siqap.vercel.app/sitemap.xml",
  };
}
