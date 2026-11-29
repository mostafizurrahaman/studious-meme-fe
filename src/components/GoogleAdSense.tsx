import Script from 'next/script';

export function GoogleAdSense() {
  const publisherId =
    process.env.NEXT_PUBLIC_GOOGLE_ADSENSE_ID?.trim() ||
    'ca-pub-7324268776480578';

  return (
    <Script
      id="google-adsense"
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`}
      crossOrigin="anonymous"
      strategy="afterInteractive"
    />
  );
}
