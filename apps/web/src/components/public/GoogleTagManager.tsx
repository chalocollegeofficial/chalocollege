import Script from "next/script";

export function GoogleTagManager() {
  return (
    <>
      <Script id="google-tag-data-layer" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
      </Script>
      <Script
        id="google-tag-manager"
        src="https://www.googletagmanager.com/gtm.js?id=GTM-PBZQKCKB"
        strategy="afterInteractive"
      />
    </>
  );
}
