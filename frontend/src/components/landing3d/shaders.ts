/**
 * Custom GLSL shaders for MedLedger's "The Living Medical Memory" 3D experience.
 * Tuned for silky bokeh depth and liquid-glass warmth on everyday laptop GPUs.
 */

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aHelix;
  attribute vec3 aNetwork;
  attribute vec3 aFlow;
  attribute vec3 aCalm;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uFormation;    // 0 = viewport scatter, 1 = assembled DNA helix
  uniform float uDisassemble;  // 0 = helix intact, 1 = peeled outward into space
  uniform float uNetwork;      // 0..1 blend into connected hospital constellation
  uniform float uFlow;         // 0..1 blend into central document memory vortex
  uniform float uCalm;         // 0..1 calm final core state
  uniform float uDarkMode;     // 0 light ivory backdrop, 1 dark moss backdrop

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    // Organic curved vortex formation from scatter -> DNA helix
    float stagger = clamp((uFormation * 1.38) - aSeed * 0.38, 0.0, 1.0);
    float easeForm = stagger * stagger * (3.0 - 2.0 * stagger);

    vec3 swirlOffset = vec3(
      sin(aSeed * 18.0 + uTime * 0.45) * (1.0 - easeForm) * 2.4,
      cos(aSeed * 13.0 + uTime * 0.35) * (1.0 - easeForm) * 1.6,
      sin(aSeed * 21.0 + uTime * 0.3) * (1.0 - easeForm) * 2.2
    );

    // Base formation position
    vec3 pos = mix(position, aHelix, easeForm) + swirlOffset;

    // Scroll-driven disassembly: peel outward organically along radial vector
    vec3 outDir = normalize(vec3(aHelix.x * 1.3 + sin(aSeed * 31.0) * 0.55, aHelix.y * 0.45 + cos(aSeed * 27.0) * 0.65, aHelix.z * 1.3 + sin(aSeed * 19.0) * 0.6));
    float disEase = uDisassemble * uDisassemble * (3.0 - 2.0 * uDisassemble);
    pos += outDir * disEase * (1.8 + aSeed * 4.4);

    // Continuous smooth morph into About constellation -> How It Works flow -> Calm core
    pos = mix(pos, aNetwork, uNetwork);
    pos = mix(pos, aFlow, uFlow);
    pos = mix(pos, aCalm, uCalm);

    // Subtle living biological breathing drift
    float driftAmp = mix(0.11, 0.05, uCalm);
    pos.x += sin(uTime * 0.55 + aSeed * 24.0) * driftAmp;
    pos.y += cos(uTime * 0.48 + aSeed * 19.0) * driftAmp;
    pos.z += sin(uTime * 0.42 + aSeed * 29.0) * (driftAmp * 0.8);

    // Gentle orbital rotation during How It Works flow
    if (uFlow > 0.01) {
      float ang = uTime * 0.22 * uFlow;
      float cs = cos(ang);
      float sn = sin(ang);
      vec2 xz = mat2(cs, -sn, sn, cs) * pos.xz;
      pos.x = xz.x;
      pos.z = xz.y;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.6, -mvPosition.z);

    // Size attenuation + subtle twinkle
    float pulse = 0.88 + 0.22 * sin(uTime * 1.4 + aSeed * 40.0);
    float pointSize = aSize * uPixelRatio * pulse * (15.5 / dist);
    gl_PointSize = clamp(pointSize, 2.0, 44.0);

    // Soft visibility across depth & states
    float depthFade = smoothstep(22.0, 4.5, dist);
    float calmFade = mix(1.0, 0.35 + 0.65 * smoothstep(0.55, 0.98, aSeed), uCalm);
    vAlpha = (0.36 + 0.56 * easeForm) * depthFade * calmFade;
    if (uDarkMode > 0.5) {
      vAlpha *= 1.05;
    }

    vGlow = smoothstep(0.45, 1.0, aSeed);
    vColor = aColor;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uDarkMode;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft bokeh circle with luminous pearl inner highlight
    float body = smoothstep(0.5, 0.06, d);
    float core = smoothstep(0.24, 0.0, d);

    vec3 highlight = mix(vec3(0.98, 0.97, 0.94), vec3(0.99, 0.91, 0.82), vGlow);
    vec3 col = mix(vColor, highlight, core * (uDarkMode > 0.5 ? 0.58 : 0.45));
    float alpha = body * vAlpha * (0.68 + 0.32 * core);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const NEXA_ORB_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    float wave =
      sin(position.x * 2.8 + uTime * 1.15) * 0.045 +
      cos(position.y * 2.5 - uTime * 0.95) * 0.04 +
      sin(position.z * 3.1 + uTime * 0.85) * 0.035;

    vec3 displaced = position + normal * wave;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    vWave = wave;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const NEXA_ORB_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDarkMode;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 2.35);

    vec3 deepTeal = vec3(0.141, 0.357, 0.349);   // #167C78
    vec3 mistBlue = vec3(0.863, 0.898, 0.941);   // #C9DAF0
    vec3 eucalyptus = vec3(0.863, 0.914, 0.894); // #BFDCD0
    vec3 champagne = vec3(0.910, 0.867, 0.733);  // #E7CF83
    vec3 forestMoss = vec3(0.204, 0.294, 0.239); // #344B3D

    float flow = 0.5 + 0.5 * sin(vNormal.y * 3.6 + vNormal.x * 2.2 - uTime * 0.75 + vWave * 14.0);
    vec3 inner = mix(deepTeal, mistBlue, smoothstep(0.15, 0.85, flow));
    inner = mix(inner, eucalyptus, smoothstep(0.55, 0.95, sin(vNormal.z * 3.0 + uTime * 0.4)) * 0.38);
    inner = mix(inner, forestMoss, smoothstep(0.85, 0.2, vNormal.y) * 0.22);

    vec3 col = mix(inner, champagne, fresnel * 0.72);
    float alpha = mix(0.76, 0.96, fresnel);
    if (uDarkMode > 0.5) {
      col = mix(col, mistBlue, fresnel * 0.22);
    }
    gl_FragColor = vec4(col, alpha);
  }
`;
