# Visual acceptance

Headless Chromium exercised the production build at 320, 390, 768, 1024 and 1440 CSS pixels in Midnight Aurora, Emerald Forest, Cosmic Violet and Daylight Studio. The matrix recorded 20 pages × 5 widths × 4 palettes plus 20 empty or partial states. All 420 captures passed the harness with zero collected page errors and zero measured layout failures. Minimum checked text/background token contrast was 4.91. Separate runs covered Memory 12, Learning 12, Life 32 and Copilot 12. They overlap the workflows and are not added to the broad count.

The suite checks keyboard focus, tooltip visibility, selected days, palette persistence, reduced motion, navigation, responsive overflow, fallback caching and offline editing. Automated token checks do not certify every rendered element. Physical devices, screen readers, installed-mode behavior, microphone and playback remain unverified. No redesign was performed.

## Representative synthetic screens

[Dashboard](rc1/aurora-ui-dark-dashboard-1440.png) · [Planner](rc1/aurora-ui-forest-planner-1440.png) · [Timeline](rc1/aurora-ui-light-calendar-1440.png) · [Settings](rc1/aurora-ui-violet-settings-1440.png)

[Twin](rc1/twin-ui-daylight-1440.png) · [Forecast](rc1/forecast-ui-midnight-1440.png) · [Simulation](rc1/sim-ui-forest-1440.png) · [Optimization](rc1/opt-ui-violet-1440.png) · [Lab](rc1/lab-ui-calendar.png) · [Memory](rc1/memory-ui-controls.png) · [Learning](rc1/learn-ui-assessment.png) · [Life comparison](rc1/life-ui-comparison.png) · [Copilot](rc1/copilot-ui-midnight-1440.png) · [Offline](rc1/phase13-ui-offline.png) · [Calendar files](rc1/phase13-ui-calendar.png)
