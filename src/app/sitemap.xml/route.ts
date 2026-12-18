import { NextResponse } from 'next/server';
import { GET as getCategoriesSitemap } from '../sitemap-categories.xml/route';
import { GET as getProductsSitemap } from '../sitemap-products.xml/route';

// Single sitemap containing every URL (well under the 50,000 URL limit), so
// crawlers/tools that do not follow sitemap indexes still see the data.
export async function GET() {
  const [categoriesXml, productsXml] = await Promise.all([
    getCategoriesSitemap().then((r) => r.text()),
    getProductsSitemap().then((r) => r.text()),
  ]);

  const urls = [categoriesXml, productsXml]
    .flatMap((xml) => xml.match(/<url>[\s\S]*?<\/url>/g) ?? [])
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;

  return new NextResponse(xml, {
    headers: { 'Content-Type': 'application/xml' },
  });
}
