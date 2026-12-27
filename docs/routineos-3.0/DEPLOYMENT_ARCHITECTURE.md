# Deployment decision · planning only

|Concern|A · Vercel, Supabase, private FastAPI|B · Linux VM, NGINX, Next.js, FastAPI and PostgreSQL|
|---|---|---|
|Cost drivers|Platform functions, database, worker uptime, private routing, storage and traffic|Reserved VM resources, managed database or local disk, backups, operational time|
|Operations|Less web host maintenance, multiple security perimeters|Host patches, TLS renewal, supervision, alerts and rollback are operator tasks|
|Connectivity|Current adapter rejects Vercel and remote database hosts. Private connectivity and authenticated TLS need proof before use.|Co-locating the services behind one network boundary matches present loopback assumptions more closely.|
|Scaling|Function concurrency requires a tested database pool and worker capacity controls.|Start with a single app instance. Scale only after externalizing per-process limits and measuring compute contention.|
|Storage and recovery|Verify provider restore to a separate instance and independent copies.|Use a protected persistent database, encrypted off-host backups and restoration exercises.|

**Initial recommendation — Option B for an authorized private pilot.** It minimizes changes to the server-to-worker trust boundary. Place NGINX on HTTPS with a reviewed origin and forwarding policy, body limits and timeouts. Expose only the web origin. Bind PostgreSQL and worker to loopback in a shared network namespace or use separately authenticated, encrypted private connections after implementing and testing an explicit hosted adapter. Never bypass the current loopback guards by falsifying environment values. Application owner filters remain essential. Use a restricted runtime role separate from migrations. No paid tier or provider feature was assumed.

Begin capacity testing near the 16 GB development envelope if build and browser rehearsal share a host. The [resource measurements](FINAL_PERFORMANCE_REPORT.md) do not determine minimum production RAM. Measure database cache, Python, Next, proxy, storage growth, WAL, simultaneous users and backups independently. Confirm worker deadlines, process-local state and restoration before scaling.

The current [Compose stack](CONTAINERIZATION_GUIDE.md) is a local rehearsal only. Production needs separate staging acceptance, current dependency review, durable recovery, network isolation, monitoring and the [hosted security gate](PRODUCTION_SECURITY_RELEASE_GATE.md).
