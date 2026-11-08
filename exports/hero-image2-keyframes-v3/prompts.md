# Image-2 写实工业重渲染提示词

## 目标

参考图只提供以下信息：

- 阀门型号与完整机械结构
- 零件数量、形状、比例和装配顺序
- 当前帧的姿势、爆炸间距、相机角度和构图

参考图**不提供**最终材质、灯光、阴影、反射、颜色管理或渲染风格。必须丢弃原图粗糙的平光、灰白背景、低动态范围、噪点、过曝白斑、廉价金属和简单 CG 质感，从零完成一次真实的工业产品级 PBR 重渲染。

## 推荐生成顺序

1. 先使用关键帧 05 生成“完整装配写实母版”。
2. 选定满意的关键帧 05 成品，作为后续四张图固定不变的 `STYLE_IDENTITY_REFERENCE`。
3. 生成关键帧 01–04 时，每次上传两张图：
   - 第一张：对应的粗糙原始关键帧，作为 `POSE_REFERENCE`；
   - 第二张：已经确认的关键帧 05 写实母版，作为 `STYLE_IDENTITY_REFERENCE`。
4. 后续四帧必须沿用母版的材质库、灯光方案、曝光、色彩、表面粗糙度和细节密度；只按 `POSE_REFERENCE` 改变零件位置和相机。

## 统一写实重渲染指令

Use the supplied rough render only as a mechanical geometry, pose, camera, framing, silhouette, and component-layout blueprint. Do not preserve or imitate its rendering style, pixels, lighting, gray or white background, flat shading, low dynamic range, noisy highlights, blown-out reflections, crude textures, or low-quality CGI appearance. This is not an upscale, cleanup, or faithful pixel reproduction. Rebuild the entire visual appearance from scratch as a new, physically based, path-traced, photorealistic industrial product render.

Preserve the valve's complete mechanical identity and all visible parts: the cast valve body, both flanges and their exact bolt-hole patterns, end-cover assembly, polished ball, valve seats, retainers, black O-rings and seals, studs, nuts, bolts, stem, stem seals, upper open actuator or mounting bracket, its internal hardware, and lower support details. Preserve component count, geometry, proportion, axial order, orientation, mechanical relationship, current assembly state, exploded spacing, camera, perspective, object scale, and framing from `POSE_REFERENCE`. Do not redesign the valve and do not add, delete, duplicate, merge, simplify, deform, or substitute parts.

Completely replace the rough source materials with a coherent real-world industrial material system:

- main body: premium cast stainless steel, subtle sand-cast micro-grain, realistic non-uniform medium roughness, fine manufacturing variation, never plastic and never uniformly chrome;
- flange faces, bores, retainers, stems and other machined areas: accurate satin-machined stainless steel with restrained radial machining marks, crisp chamfers and physically plausible anisotropic highlights;
- central ball and precision stem surfaces: clean mirror-polished stainless steel with controlled studio reflections, readable curvature and no clipped white blobs;
- bolts, studs and nuts: distinct brushed or zinc-toned steel, crisp thread and edge definition, realistic contact shading;
- valve seats and seals: dense matte graphite, PTFE or black elastomer appearance with subtle microtexture and correct low reflectance;
- cavities and internal interfaces: physically plausible darker occlusion while retaining readable engineering detail.

Create a new invisible professional studio lighting environment while keeping the final canvas transparent: a large diffused rectangular key light from upper front-left at approximately 45 degrees, a long soft strip light from rear-right to draw clean rim highlights along the flanges and body, a broad low-intensity frontal fill to reveal cavities and fasteners, and a soft overhead bounce for controlled separation. Use neutral daylight color around 5400–5600 K with only a very subtle cooler rim. Produce long, continuous, realistic highlight gradients across curved metal, deep but readable contact shadows between parts, accurate Fresnel reflections, global illumination, ray-traced interreflection, ambient occlusion, and high dynamic range without crushed blacks or blown highlights.

The result must look like a top-tier commercial photograph of a real manufactured valve captured in a professional industrial product studio: physically plausible, tactile, heavy, precise, premium, restrained and believable. Use high depth of field so every exploded component is sharply readable. No cinematic blur, motion blur or shallow-focus loss. Preserve fine edges, bolt holes, threads, seals, machining marks and cast texture at the highest available output quality.

Output a landscape 16:9 PNG at the highest available resolution with genuine transparent RGBA outside the valve and its separated parts. The lighting environment must illuminate and reflect in the metal but remain invisible. Do not render a backdrop, gray field, white field, floor, horizon, pedestal, gradient, reflection plane or contact-shadow plane. Keep clean straight-alpha edges with no white, gray or dark fringe. Do not add text, logo, watermark, labels, arrows, callouts or decorative elements.

Reject these failure modes: copying the original rough render style; flat uniform silver; cheap chrome everywhere; plastic-looking body; white clipped highlights; gray background; missing or extra fasteners; duplicated seals; warped circular flanges; oval bolt holes; fused components; melted edges; impossible threads; changed camera; changed exploded spacing; changed assembly state; cropped components; inconsistent material or lighting between frames.

## 关键帧 05：完整装配写实母版

Reference: `keyframe-05-public-0240-source-0240.png`.

Create the master photorealistic appearance for the entire five-frame set. Preserve the exact fully assembled state, three-quarter camera, perspective, framing, object scale and orientation from the reference. Keep the front-right flange dominant with its complete circular bore and bolt-hole pattern, the left flange visible behind, the rounded cast body centered, all lower drain and fastener details intact, and the rectangular open upper actuator or mounting bracket with its square stem and visible internal hardware. Keep every component fully assembled with no exploded gaps.

Treat this output as the permanent material-and-lighting authority for all later frames. Prioritize realistic cast stainless steel, distinguishable machined surfaces, mirror-polished precision parts, matte black seals, controlled studio reflections, tactile manufacturing detail and premium industrial product-photography realism. Do not preserve the source image's white field, crude highlights or simple CGI shading.

## 关键帧 01：最大展开

`POSE_REFERENCE`: `keyframe-01-public-0001-source-0001.png`  
`STYLE_IDENTITY_REFERENCE`: 已确认的关键帧 05 写实母版

Use `POSE_REFERENCE` as the sole authority for component positions, camera and composition. Preserve the exact maximum-explosion state: polished ball at the center; left end-cover and fastener cage far left; large cast body and flange section far right; every seat, retainer, seal, ring, spacer and fastener group separated in the exact horizontal order and spacing; lower support components separated below; long stem, seals, upper mounting assembly and fasteners separated above. Keep all distant parts fully inside the frame. Do not assemble or compress the layout. Render every part using exactly the approved materials, lighting, exposure and realism of `STYLE_IDENTITY_REFERENCE`, not the rough appearance of `POSE_REFERENCE`.

## 关键帧 02：开始收拢

`POSE_REFERENCE`: `keyframe-02-public-0060-source-0031.png`  
`STYLE_IDENTITY_REFERENCE`: 已确认的关键帧 05 写实母版

Use `POSE_REFERENCE` as the sole authority for component positions, camera and composition. Preserve this exact partially contracted exploded state: central ball fixed on the horizontal and vertical axes; left end-cover cage and right cast-body section still separated; intermediate seats, retainers, black seals, rings and fastener groups closer to the ball but retaining the exact visible gaps; stem and upper and lower components remaining vertically separated as shown. Do not revert to the wider first-frame spacing and do not assemble it further. Transfer only the approved photoreal material and studio-lighting system from `STYLE_IDENTITY_REFERENCE`.

## 关键帧 03：中间爆炸状态

`POSE_REFERENCE`: `keyframe-03-public-0120-source-0061.png`  
`STYLE_IDENTITY_REFERENCE`: 已确认的关键帧 05 写实母版

Use `POSE_REFERENCE` as the sole authority for pose, three-dimensional perspective, exploded distances and framing. Preserve the central polished ball at the intersection of the valve axis and stem axis, the perspective-visible flange bores, the left and right body sections, all seats, retainers, O-rings, sealing rings, fastener groups, stem parts, upper mounting components and lower support pieces at exactly the shown intermediate locations. Do not flatten this view into an orthographic diagram and do not move any part toward either endpoint. Re-render from scratch with the identical approved materials and invisible studio-light rig from `STYLE_IDENTITY_REFERENCE`.

## 关键帧 04：接近装配完成

`POSE_REFERENCE`: `keyframe-04-public-0180-source-0098.png`  
`STYLE_IDENTITY_REFERENCE`: 已确认的关键帧 05 写实母版

Use `POSE_REFERENCE` as the sole authority for pose, camera and partial-assembly state. Preserve the assembled main cast body, right flange, top stem and rectangular open upper bracket exactly as shown. Keep the left end-cover or flange assembly and intervening seals, rings, seat and retainer separated along the horizontal axis by the exact reference gaps. Preserve the exposed internal upper-bracket hardware and lower fasteners. Do not close the remaining left-side gaps and do not explode already assembled parts. Apply the same real cast steel, machined metal, polished precision surfaces, black seal materials, exposure and studio-lighting character as `STYLE_IDENTITY_REFERENCE`.
