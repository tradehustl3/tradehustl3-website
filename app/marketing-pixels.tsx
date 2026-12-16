"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { optionalTrackingAllowed, subscribeToTrackingPreference } from "./tracking-preference";

export {
  TRACKING_PREFERENCE_EVENT,
  TRACKING_PREFERENCE_KEY,
  globalPrivacyControlOn,
  optionalTrackingAllowed,
  subscribeToTrackingPreference,
} from "./tracking-preference";

const MARKETING_PATHS = new Set([
  "/",
  "/book",
  "/book/sample",
  "/book/sample/read",
  "/top-10-trades",
  "/resume-builder",
  "/resume-builder/hvac",
  "/resume-builder/electrician",
  "/resume-builder/electrical",
  "/resume-builder/plumbing",
  "/resume-builder/construction-carpentry",
  "/resume-builder/facilities-maintenance",
  "/resume-builder/welding-fabrication",
  "/resume-builder/general-labor",
]);

export function MarketingPixels() {
  const pathname = usePathname();
  const allowed = useSyncExternalStore(
    subscribeToTrackingPreference,
    () => MARKETING_PATHS.has(pathname) && optionalTrackingAllowed(),
    () => false,
  );

  if (!allowed) return null;

  return (
    <>
      <Script id="pinterest-base" strategy="afterInteractive">{`
        !function(e){if(!window.pintrk){window.pintrk=function(){
        window.pintrk.queue.push(Array.prototype.slice.call(arguments))};
        var n=window.pintrk;n.queue=[],n.version="3.0";
        var t=document.createElement("script");t.async=!0;t.src=e;
        var r=document.getElementsByTagName("script")[0];
        r.parentNode.insertBefore(t,r)}}("https://s.pinimg.com/ct/core.js");
        pintrk('load', '2614218071063');
        pintrk('page');
      `}</Script>
      <Script id="meta-pixel" strategy="afterInteractive">{`
        !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){
        n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];
        t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', '2260020274539615');
        fbq('track', 'PageView');
      `}</Script>
    </>
  );
}
