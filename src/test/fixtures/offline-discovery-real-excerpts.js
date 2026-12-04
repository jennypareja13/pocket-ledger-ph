/*
 * Regression evidence supplied from the real PocketVault main build
 * (bfb90eef80fca74f21fafe5fcf3227833fa8c83b).
 * Filenames below are illustrative excerpts only; tests must not depend on hashes.
 */

// REAL BUILD EXCERPT: Vite emits template-literal dynamic imports.
component:el(()=>P_(()=>import(`./_shell-ojWkY-C-.js`),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12])));
component:el(()=>P_(()=>import(`./auth-Dy-gVZox.js`),__vite__mapDeps([20,2,5,19,21])),`component`);
component:el(()=>P_(()=>import(`./privacy-notice-LGCZk-3a.js`),[]),`component`);

// REAL BUILD EXCERPT: preload map entries are bare assets/ paths.
__vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=[
  "assets/_shell-ojWkY-C-.js",
  "assets/dist-B1k6dk6w.js",
  "assets/input-HY2eCE9_.js",
  "assets/sonner-QOIPrHGl.js"
]))=>i.map((index)=>d[index]);

// SYNTHETIC: no CSS url() reference exists in the supplied real build.
// This protects CSS dependency parsing when a future build includes local assets.
@font-face { font-family: Example; src: url("./example-font.woff2"); }
