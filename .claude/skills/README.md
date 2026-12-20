# Three.js Skills

Agent skills for Three.js (targets three.js r186), used by Claude Code when a
request matches their context. Each `threejs-*/SKILL.md` is loaded automatically
when relevant (e.g. ask to build a scene → `threejs-fundamentals`; add lights →
`threejs-lighting`).

## Skills

| Skill | Covers |
| --- | --- |
| threejs-fundamentals | Scene, cameras, renderer, animation loop, transforms, math, cleanup |
| threejs-geometry | Built-in shapes, BufferGeometry, instancing, batching, points, lines |
| threejs-materials | Basic/Lambert/Phong/Standard/Physical/Toon, blending, stencil, env maps |
| threejs-textures | Loading, color spaces, UV channels, render targets, texture memory |
| threejs-lighting | Light types and units, shadows, HDR/IBL, light probes, performance |
| threejs-animation | Keyframe, skeletal and morph-target animation, clip blending |
| threejs-loaders | glTF (Draco/meshopt/KTX2), models, textures, HDR/EXR, caching, disposal |
| threejs-interaction | Raycasting, camera controls, gizmos, drag, hover, box selection |
| threejs-shaders | GLSL vertex/fragment shaders, chunks, instanced attributes, TSL |
| threejs-postprocessing | Composer pass chains, bloom, DoF, AO, custom screen effects |
| threejs-performance | Render stats, draw-call reduction, fill rate, GPU compute |
| threejs-react-three-fiber | React Three Fiber and drei: scene graph as JSX, hooks, events |
| threejs-asset-pipeline | gltf-transform: compress/optimize/validate glTF, KTX2, gltfjsx |

## Source

Copied from [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills).
See `LICENSE` for the original license.
