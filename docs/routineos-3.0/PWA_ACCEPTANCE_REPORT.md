# PWA acceptance

The production server on loopback served the standalone manifest with dashboard start URL and SVG, 192 and 512 PNG icons. Chromium registered the worker, awaited readiness, switched offline and navigated to the fallback. The cache inspection compared its contents with exactly the public icons and offline page. Requests to authenticated APIs do not enter the cache. Dynamic pages use network navigation and private no-store headers.

Version 3 changes the public fallback. Activation deletes obsolete RoutineOS public/icon caches only and claims clients. Existing tabs can keep the previous worker until closed. Do not force activation through pending edits. Queue schema and worker versions are independent. A later incompatible queue must use a new key and offer review before migration.

This verifies prerequisites and browser fallback. Physical installation, native app launch, mobile OS eviction, upgrade with multiple installed clients, closed-device notifications and background sync remain unverified or unsupported.
