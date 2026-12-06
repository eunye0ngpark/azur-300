import * as THREE from 'three';
import { shoreZ } from './coast-town.js';

export const NOISE = `
float coastHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float coastNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(coastHash(i), coastHash(i + vec2(1, 0)), f.x),
             mix(coastHash(i + vec2(0, 1)), coastHash(i + vec2(1)), f.x), f.y);
}
float coastFbm(vec2 p) {
  float sum = 0., amp = .5;
  for(int i = 0; i < 4; i++) {
    sum += amp * coastNoise(p);
    p = mat2(1.62, 1.21, -1.21, 1.62) * p + 17.2;
    amp *= .5;
  }
  return sum;
}
`;
const atmosphere = `
vec3 horizonColor(float golden) {
  return mix(vec3(.43, .69, .91), vec3(.99, .72, .51), golden);
}
vec3 skyTone(vec3 d, vec3 sun, float golden) {
  float h = max(d.y, 0.);
  vec3 zenith = mix(vec3(.065, .285, .72), vec3(.22, .34, .53), golden);
  vec3 c = mix(horizonColor(golden), zenith, pow(h, .51));
  float alignment = max(dot(d, sun), 0.);
  return c + vec3(1., .77, .51) * pow(alignment, 14.) * mix(.18, .39, golden);
}`;
const worldVertex = `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function makeSky(uniforms) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms, vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 vWorld;
      uniform float uTime, uGolden;
      uniform vec3 uSun;
      ${NOISE}
      ${atmosphere}
      void main() {
        vec3 d = normalize(vWorld - cameraPosition);
        vec3 col = skyTone(d, uSun, uGolden);
        float alt = max(d.y, 0.);
        vec2 plane = d.xz / max(.028, alt + .06);
        vec2 p = mat2(.92, .39, -.39, .92) * plane + vec2(2.5, .03 * uTime / 60.);
        // Increasing cloud frequency towards the horizon gives the sky depth.
        float coarse = coastFbm(p * vec2(.50, .96));
        float wisps = coastFbm(p * vec2(.55, 4.0) + coarse * 2.);
        float cloud = smoothstep(.57, .70, coarse + .11 * (wisps - .5));
        cloud += .21 * smoothstep(.55, .74, wisps) * smoothstep(.24, .71, alt);
        cloud *= smoothstep(.004, .10, alt);
        vec3 cloudColor = mix(vec3(1.07, 1.07, 1.04), vec3(1.17, .86, .68), uGolden);
        col = mix(col, cloudColor, cloud * .73);
        float angle = acos(clamp(dot(d, uSun), -1., 1.));
        float disc = 1. - smoothstep(.0042, .0055 + fwidth(angle), angle);
        col += vec3(1., .82, .57) * (disc * 8. + exp(-angle * 60.) * .74);
        if (uGolden > .5) {
          float facing = max(0., dot(normalize(d.xz + vec2(.00001)),normalize(uSun.xz)));
          float warm = .24 + .76 * pow(facing,3.);
          vec3 afterglow = mix(vec3(1.0,.105,.027),vec3(2.45,.42,.022),warm);
          col = mix(afterglow,vec3(.60,.057,.018),smoothstep(-.025,.29,alt));
          col = mix(col,vec3(.095,.048,.043),smoothstep(.22,.75,alt));
          // Project two cloud decks into the sky. At low elevation their
          // perspective compresses the distant streaks towards the horizon.
          vec2 sheet = d.xz / (.09+alt) + vec2(.0004*uTime,0.);
          vec2 drift = vec2(coastFbm(sheet*.8),coastFbm(sheet*1.1+9.));
          float veil = coastFbm(sheet*vec2(.92,3.8)+drift*2.7);
          float bank = coastFbm(sheet*vec2(.78,2.35)+drift*2.+3.);
          float cover = smoothstep(.39,.62,bank+.18*(veil-.45))*smoothstep(.008,.08,alt);
          vec3 lit = mix(vec3(.94,.075,.019),vec3(2.05,.19,.018),warm);
          vec3 underside = mix(lit,vec3(.15,.033,.017),smoothstep(.41,.60,bank));
          col = mix(col,lit,.38*smoothstep(.48,.66,veil)*smoothstep(.006,.05,alt));
          col = mix(col,underside,cover*.96);
          col += vec3(2.2,.64,.085)*exp(-angle*14.)*(1.-cover*.8);
          col += vec3(8.,4.8,1.45)*(1.-smoothstep(.007,.008+fwidth(angle),angle))*(1.-cover*.88);
        }
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.name = 'Mediterranean_sky';
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  return sky;
}

// The sea and its translucent-looking shelf are one opaque surface with a
// distance-to-shore field. Foam follows the sloped beach through every camera.
export function makeWater(uniforms) {
  const xs = [-36000, -6800, -3800];
  for (let x = -2740; x <= 2740; x += 5) xs.push(x);
  xs.push(3800, 6800, 36000);
  const depthSteps = [0, 1, 3, 8, 18, 40, 85, 180, 420, 900, 1900, 6000, 36000];
  const verts = [], depth = [], idx = [];
  for (const offset of depthSteps) {
    for (const x of xs) {
      const shore = shoreZ(THREE.MathUtils.clamp(x, -2740, 2740));
      verts.push(x, -2.50, shore + offset);
      depth.push(offset);
    }
  }
  for (let j = 0; j < depthSteps.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs.length * j + i, b = a + xs.length;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('shelf', new THREE.Float32BufferAttribute(depth, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const water = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute float shelf;
      varying float vShelf;
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        vShelf = shelf;
        gl_Position = projectionMatrix * viewMatrix * w;
        // The visible sea horizon from ~47 m lies beyond the scene's 4 km clip.
        gl_Position.z = min(gl_Position.z, gl_Position.w * .999995);
      }`,
    fragmentShader: `
      varying vec3 vWorld;
      varying float vShelf;
      uniform float uTime, uGolden;
      uniform vec3 uSun;
      ${NOISE}
      ${atmosphere}
      // Gradient of non-periodic, band-limited noise. The two components form
      // the surface slope, without the parallel grooves of a sinusoidal height map.
      vec2 waveGradient(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
        vec2 du = 30. * f * f * (f * (f - 2.) + 1.);
        float a = coastHash(cell), b = coastHash(cell + vec2(1,0));
        float c = coastHash(cell + vec2(0,1)), d = coastHash(cell + 1.);
        return du * vec2(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x));
      }
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        vec3 V = normalize(toEye);
        float dist = length(toEye);
        vec2 p = vWorld.xz;
        float footprint = max(length(dFdx(p)), length(dFdy(p)));
        float t = uTime;
        float warp = coastNoise(p * .035 + vec2(t*.009, 0.));
        mat2 wind = mat2(.89, .46, -.46, .89);
        mat2 crossWind = mat2(.67, -.74, .74, .67);
        vec2 seaPatch = wind * p;
        vec2 chop = waveGradient(seaPatch * vec2(.16,.34) + vec2(t * .092, -t * .13) + warp * 1.76);
        vec2 ripple = waveGradient(crossWind * p * vec2(.44,.92) + vec2(-t * .11, t * .21) - warp * .84);
        vec2 wavelet = waveGradient(seaPatch * vec2(1.68,2.93) + vec2(t * .16, -t * .35));
        vec2 slope = (chop * wind) * vec2(.048,.058) / (1. + footprint * .35);
        slope += (ripple * crossWind) * vec2(.044,.056) / (1. + footprint * .92);
        slope += (wavelet * wind) * vec2(.022,.031) / (1. + footprint * footprint * 3.4);
        // Two directional swells carry readable, moving ridges through the bay.
        vec2 dirA = normalize(vec2(.79, .61)), dirB = normalize(vec2(-.42, .91));
        float phaseA = dot(p, dirA) * .105 - t * 1.06;
        float phaseB = dot(p, dirB) * .19 - t * 1.62;
        float swellAA = 1. / (1. + footprint * .075);
        slope += (dirA * cos(phaseA) * .061 + dirB * cos(phaseB) * .031) * swellAA;
        vec3 N = normalize(vec3(-slope.x, 1., -slope.y));
        float bottom = exp(-max(0., vShelf + (warp - .5) * 7.) / 19.);
        vec3 deep = mix(vec3(.002, .065, .55), vec3(.050, .132, .204), uGolden);
        vec3 shallow = mix(vec3(.028, .53, .72), vec3(.21, .34, .30), uGolden);
        vec3 water = mix(deep, shallow, bottom);
        float patches = coastNoise(seaPatch * vec2(.025,.055) + warp*.71);
        water *= .88 + .17 * patches + .043 * chop.y / (1. + footprint);
        vec3 reflection = reflect(-V, N);
        float fresnel = .025 + .975 * pow(1. - max(0., dot(V, N)), 5.);
        water = mix(water, skyTone(reflection, uSun, uGolden), .025 + fresnel * .22);
        water = mix(water, vec3(.003, .10, .64), (1. - bottom) * (1. - uGolden) * .38);
        vec3 H = normalize(uSun + V);
        float highlight = pow(max(dot(N, H), 0.), 185. / (1. + min(footprint, 7.) * .25));
        water += mix(vec3(.84, .92, .94), vec3(1., .69, .42), uGolden) * highlight * (2.35 / (1. + footprint*.07));
        float facets = smoothstep(.042,.134,dot(slope,normalize(uSun.xz)));
        water += vec3(.12,.17,.20)*facets*(.33+.67*pow(max(0.,dot(reflection,uSun)),6.))/(1.+footprint*.45);
        float shoreDistance = vShelf + (warp - .5) * 5.4 + 1.1 * sin(p.x * .057 + t*.14);
        float wave = sin(shoreDistance * 1.13 - t * 1.17 + coastFbm(p*.09) * 2.2);
        float breakzone = exp(-max(0., shoreDistance) / 5.7);
        float bubbles = mix(.5, coastNoise(p*.84 + vec2(0., t*.08)), 1. / (1. + footprint * .7));
        float foam = breakzone * smoothstep(.50, .97, wave + bubbles * .24) * (.35 + bubbles * .45);
        foam += .14 * exp(-max(0., vShelf) * 1.8);
        // Sparse offshore whitecaps emerge on the moving crests, broken up by
        // broad patches so they do not form a repeating dotted texture.
        float foamPatch = coastFbm(p * .018 + vec2(t*.013, -t*.008));
        float capCrest = .72 * sin(phaseA) + .28 * sin(phaseB);
        float cap = smoothstep(.82, .94, capCrest + .08 * coastNoise(p * .16)) * smoothstep(.57, .67, foamPatch);
        cap *= smoothstep(260., 450., vShelf) * (1. - smoothstep(1800., 2900., vShelf));
        cap *= 1. / (1. + footprint * .35);
        foam = clamp(foam + cap * .24, 0., .78);
        water = mix(water, vec3(.90,.96,.98), foam);
        float haze = 1. - exp(-dist * .000075);
        water = mix(water, horizonColor(uGolden) * .83, haze * .32);
        if (uGolden > .5) {
          vec2 sunward=normalize(uSun.xz);
          float alignment=max(dot(normalize(-V.xz),sunward),0.);
          float grazing=pow(1.-clamp(V.y,0.,1.),3.);
          vec3 dusk=mix(vec3(.034,.029,.027),vec3(.35,.074,.027),grazing);
          dusk+=vec3(.49,.092,.012)*pow(alignment,7.)*(.25+.75*grazing);
          float across=dot(normalize(-V.xz),vec2(sunward.y,-sunward.x));
          float sigma=.020+.10*V.y;
          float path=exp(-.5*across*across/(sigma*sigma))*pow(alignment,8.);
          float facet=dot(slope,sunward);
          float broken=mix(smoothstep(-.048,.072,facet),.53,smoothstep(3.,45.,footprint));
          dusk+=vec3(3.5,1.35,.20)*path*broken*(.28+.72*grazing);
          dusk+=vec3(.45,.18,.12)*facet/(1.+.2*footprint);
          water=mix(dusk,vec3(.78,.40,.25),foam);
        }
        gl_FragColor = vec4(water, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  water.name = 'Baie_des_Anges_water';
  water.renderOrder = 900;
  water.frustumCulled = false;
  return water;
}
