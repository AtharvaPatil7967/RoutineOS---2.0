# Aurora visual asset registry

OpenAI image generation produced six new renders for RoutineOS Aurora during Phase 2.1. The two user screenshots informed atmosphere and hierarchy only. Each render used a text prompt, with no reference image input. The application serves only local WebP copies. The original PNGs remain in the generating session on the workstation.

| WebP | Source PNG | Intended width in pixels | Bytes | Placement |
| --- | --- | ---: | ---: | --- |
| [veil](../../public/aurora/veil.webp) | exec-60de00f9-09b1-454f-bff5-c379d6c30b6a.png | 1600 | 77842 | Landing cover, access and welcome |
| [veil-small](../../public/aurora/veil-small.webp) | exec-60de00f9-09b1-454f-bff5-c379d6c30b6a.png | 768 | 23792 | Same surfaces through 768px |
| [copilot](../../public/aurora/copilot.webp) | exec-498ac6bf-aba3-431d-8d34-64e5eba74760.png | 440 | 26402 | Weekly briefing and blank conversation |
| [achievement](../../public/aurora/achievement.webp) | exec-dbbc96dd-30fc-4fe9-b486-668f51714c5a.png | 256 | 20808 | Goal setup and opted-in celebrations |
| [twin](../../public/aurora/twin.webp) | exec-df4ac93d-bf30-42f1-8fe5-dad76390ea70.png | 210 | 9146 | Live Digital Twin hero, 174px with responsive sizing |
| [simulation](../../public/aurora/simulation.webp) | exec-96230ebd-146d-4977-b294-c6a4ba6a1769.png | 210 | 12418 | Simulation Studio, planned |
| [experiment](../../public/aurora/experiment.webp) | exec-f3e05049-849c-447a-9b60-5b7c33ca13f7.png | 210 | 8890 | Experiment Lab, planned |

Local Sharp conversion used aspect-preserving resize and WebP quality 86. Alpha is retained for the five standalone objects. Serve these precompressed files directly. Keep dimensions reserved. Roadmap icons are decorative, lazy-loaded and accompanied by visible availability text. No runtime generation, external image hosts or canvas renderer. Retain the existing local font stack, Lucide icons, brand and legacy alpine file.

## Generation prompts

Except for the panoramic backdrop, append this art direction to each prompt.

> Single isolated square product render on a transparent background for the RoutineOS Aurora icon family. Entire object centered with 12% clear padding on every side. Soft studio lighting, sophisticated 3D dark ceramic and optical glass, precise teal and violet highlights, premium tactile industrial design. No backdrop, lettering, trademarks, UI or watermark.

### veil

A panoramic 2:1 horizontal ultra wide abstract Aurora landscape as a background for a luxury operating system. In a deep blue black void, layers of luminous translucent mint, jade and icy turquoise glass silk form an ethereal sweeping ribbon wave, curving like a soft S from lower left toward upper right. Fine parallel glowing filament lines and volumetric gauze form the rippled sculptural surface with translucent folds, the far right rim refracts into cobalt and violet, a few tiny delicate stars. Rich dark navy almost-black negative space at top and left, flowing aurora curve concentrated in right two thirds and center. Minimal, beautifully refined cinematic 3D render. No objects, no text, no letters, no logo.

### copilot

An original lovable small levitating AI companion product mascot in three-quarter view, looking slightly toward the left. A single rounded chubby squircle head with highly polished black glass visor and two simple vertical glowing mint pill eyes, a thick dimensional silvery-white ceramic outer helmet, two tiny midnight disk headphone ears with cyan rings, a tiny floating white ceramic torso, two tiny floating flipper hands. A small teal diamond inset in chest. Cyan and violet edge lighting, very legible at icon size, charming friendly proportions. No legs, no clutter, no text, no platform.

### achievement

A sculptural award for completing a goal. Single elegant modern five point star made of thick faceted pale champagne gold glass, mounted on a small midnight ceramic tiered plinth with a luminous mint ring. Tiny floating golden confetti diamonds. Joyous and luxurious.

### twin

A collectible Digital Twin emblem: two slightly offset smooth sculptural human head profile busts facing left, one polished dark ceramic and one translucent luminous teal crystal, minimalist faceless silhouettes with subtle spectral cyan highlights. No masks or neck details.

### simulation

A collectible Simulation Studio emblem: polished midnight ceramic sphere hovering inside two interlocking translucent cyan glass and violet tilted orbital rings, tiny silver satellite bead. Contemporary celestial desktop sculpture.

### experiment

A collectible Experiment Lab emblem: scientific conical Erlenmeyer glass flask with a dark ceramic stopper rim, glowing lavender liquid inside, three suspended mint bubbles rising, minimalist premium high-end instrument.
