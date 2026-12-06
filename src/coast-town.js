// An interpretive model of the Baie des Anges. Coordinates and heights are metres.
// The waterfront is a single curve shared by the water mesh, beach, road and streets.
import * as THREE from 'three';
import {addLandmarks} from './inland-landmarks.js';

// A straight frontage leaves the complete sea-facing hemisphere open.
export function shoreZ() { return 66; }
export function shoreSlope() { return 0; }
function terrainHeight(x,inland) {
  const rise=THREE.MathUtils.smoothstep(inland,315,475);
  const hill=(cx,cy,w,d,h)=>h*Math.exp(-(((x-cx)/w)**2+((inland-cy)/d)**2));
  return .01+rise*(hill(-135,440,148,112,63)+hill(310,605,270,160,86)+hill(-650,770,390,240,95)+5*(1+Math.sin(x*.019+inland*.032)));
}
function ramp(a,b,v) { return THREE.MathUtils.smoothstep(v,a,b); }

// Small, measured facade motifs, painted once. Mipmaps filter rails and shutters
// as they recede. Facades farther down the bay all use these same three textures.
function facadeTexture(style, random) {
  const canvas = document.createElement('canvas');
  const s = 128, count = 4;
  canvas.width = canvas.height = s * count;
  const ctx = canvas.getContext('2d');
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      ctx.save();
      ctx.translate(col * s, row * s);
      ctx.fillStyle = ['#eee6d8', '#e7e2d4', '#e2e0d6'][style];
      ctx.fillRect(0, 0, s, s);
      const v = Math.floor(random() * 200);
      ctx.fillStyle = 'rgba(77,62,51,.045)';
      for (let k = 0; k < 9; k++) ctx.fillRect(random() * s, 0, random() * 10, s);
      ctx.fillStyle = '#b5ada1';
      ctx.fillRect(0, 117, s, 3);
      ctx.fillStyle = '#f7f1e1';
      ctx.fillRect(0, 114, s, 3);
      const x = style === 2 ? 20 : 37;
      const w = s - x * 2, y = style === 2 ? 22 : 18, h = 82;
      ctx.fillStyle = '#c3bcaf';
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      ctx.fillStyle = '#606466';
      ctx.fillRect(x, y, w, h);
      const glass = ctx.createLinearGradient(x, y, x + w, y + h);
      glass.addColorStop(0, v > 90 ? '#809395' : '#535b5e');
      glass.addColorStop(1, v > 130 ? '#c2bfb6' : '#353e40');
      ctx.fillStyle = glass;
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
      ctx.fillStyle = '#c7c3b6';
      ctx.fillRect(63, y + 2, 2, h - 4);
      ctx.fillRect(x + 2, y + 20, w - 4, 2);
      if (style < 2) {
        const shutter = ['#7d8880', '#909b91', '#89908a', '#999488'][(v + style) % 4];
        const closed = v < 30;
        for (const sx of closed ? [x, 64] : [x - 22, x + w + 3]) {
          ctx.fillStyle = '#aaa69c';
          ctx.fillRect(sx + 2, y + 2, 20, h);
          ctx.fillStyle = shutter;
          ctx.fillRect(sx, y, closed ? w / 2 : 19, h);
          ctx.fillStyle = 'rgba(47,58,55,.36)';
          for (let slat = y + 5; slat < y + h - 3; slat += 4) ctx.fillRect(sx + 2, slat, closed ? w / 2 - 4 : 15, 1);
        }
      } else if (v < 115) {
        ctx.fillStyle = '#d5c3a8';
        ctx.fillRect(x, y, w, 9 + v / 4);
      }
      const balcony = style !== 1 || v < 120;
      if (balcony) {
        const left = style === 2 ? 2 : x - 8, right = s - left;
        ctx.fillStyle = '#5d6261';
        ctx.fillRect(left, 77, right - left, 3);
        ctx.fillRect(left, 96, right - left, 2);
        for (let bar = left; bar < right; bar += 5) ctx.fillRect(bar, 79, 1.6, 18);
        ctx.fillStyle = '#a09c94';
        ctx.fillRect(left - 2, 102, right - left + 4, 5);
        ctx.fillStyle = '#f0e8db';
        ctx.fillRect(left - 2, 99, right - left + 4, 3);
      }
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function geometryWriter() {
  const positions = [], colors = [], uvs = [], indices = [];
  return {
    quad(a, b, c, d, color, uv = [0, 0, 1, 1]) {
      const start = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      for (let i = 0; i < 4; i++) colors.push(color.r, color.g, color.b);
      uvs.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    },
    make(name, material, parent) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = name;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    },
  };
}

function mainland(group) {
  const columns = 264, rows = 108, verts = [], colors = [], indices = [];
  const olive = new THREE.Color(0x435a48), rock = new THREE.Color(0x858879);
  const plain = new THREE.Color(0xa6a497), c = new THREE.Color();
  for (let j = 0; j <= rows; j++) {
    const inland = 59 + (1950 - 59) * j / rows;
    for (let i = 0; i <= columns; i++) {
      const x = -2740 + 5480 * i / columns, z = shoreZ(x) - inland;
      const height = terrainHeight(x, inland);
      verts.push(i===0?-36000:i===columns?36000:x, height, j===rows?-36000:z);
      const mosaic = .45 + .26 * Math.sin(x / 56 + z / 30) + .21 * Math.cos(x / 83 - z / 47)
        + .16 * Math.sin(x / 22 + Math.sin(z / 37)) * Math.cos(z / 13);
      c.copy(olive).lerp(rock, Math.max(0, mosaic - .29)).lerp(plain, 1 - ramp(190, 430, inland));
      colors.push(c.r, c.g, c.b);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i;
      indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1}));
  terrain.name = 'Inland_ground';
  terrain.receiveShadow = true;
  group.add(terrain);
}

export function addCoastalTown(group, random) {
  mainland(group);
  const facades = [geometryWriter(), geometryWriter(), geometryWriter()];
  const roofSurfaces = geometryWriter();
  const trim = geometryWriter();
  const terracottas = [0xb95331, 0xc66c41, 0x985039, 0xd17b4e, 0xaa6046];
  const stuccos = [0xf2ce78, 0xde9763, 0xd58270, 0xf1e2c6, 0xe7b152, 0xc98f74, 0xd9a7a1, 0xe9c7a0, 0xa7bdad, 0xf3deaa];
  const stone = new THREE.Color(0xcac4b9);
  const foundations = new THREE.Color(0xa69e8e);
  const groves = [];
  function groundAt(x,z) {
    return terrainHeight(x,shoreZ(x)-z);
  }

  function building(cx, inland, w, depth, floors, style) {
    const z = shoreZ(cx) - inland;
    const rotation = Math.atan(shoreSlope(cx)) + (random() - .5) * (inland < 175 ? .13 : .34);
    const cs = Math.cos(rotation), sn = Math.sin(rotation);
    const W = w / 2, D = depth / 2;
    const corners = [[-W,D],[W,D],[W,-D],[-W,-D]];
    const sampledHeights = corners.map(([x,dz]) => groundAt(cx+x*cs-dz*sn,z+x*sn+dz*cs));
    const ground = Math.max(...sampledHeights) + .08;
    const point = (x, y, dz) => [cx + x * cs - dz * sn, ground + y, z + x * sn + dz * cs];
    if (Math.abs(cx)<650 && inland < 310 && inland > 114 && random() > .26) {
      // Courtyards and small gardens provide scale and break up the street wall.
      for(let k=0;k<2+Math.floor(random()*3);k++){
        const localX = (random()-.5)*w*1.07;
        const localZ = -D-2.5-random()*3.5;
        const [gx,,gz] = point(localX,0,localZ);
        groves.push([gx,gz,3.3+random()*4.4,random()<.26]);
      }
    }
    const height = floors * (style === 2 ? 2.88 : 3.15);
    const wall = new THREE.Color(stuccos[Math.floor(random() * stuccos.length)]);
    const roof = new THREE.Color(terracottas[Math.floor(random() * terracottas.length)]);
    // Street-facing loggias, shop awnings and corner cupolas on the promenade.
    if(inland<100 && Math.abs(cx)<360){
      const block=new THREE.Group();block.position.set(cx,ground,z);block.rotation.y=-rotation;group.add(block);
      const limestone=new THREE.MeshStandardMaterial({color:0xd6c7ac,roughness:.95});
      const iron=new THREE.MeshStandardMaterial({color:0x484944,roughness:.83});
      const awning=new THREE.MeshStandardMaterial({color:[0x52796c,0x955946,0xbca06b][style],roughness:1});
      function piece(x,y,z,w,h,d,material){
        const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
        part.position.set(x,y,z);block.add(part);return part;
      }
      const bays=Math.max(2,Math.round(w/4.6));
      for(let b=0;b<bays;b++){
        const x=(b+.5)*w/bays-W, span=w/bays*.78;
        piece(x,2.7,D+.54,span,.13,1.14,awning).rotation.x=.15;
        for(let f=1;f<floors;f+=style===0?1:2){
          const y=f*height/floors;
          piece(x,y,D+.49,span,.19,1.03,limestone);
          piece(x,y+.88,D+.94,span,.07,.07,iron);
          for(let n=0;n<7;n++)piece(x+span*(n/6-.5),y+.46,D+.94,.055,.85,.055,iron);
        }
      }
      // The courtyard side faces the opening camera as well.
      const floorsWithBalconies=style===1?[2,3]:[1,floors-1];
      for(const f of floorsWithBalconies){
        const y=f*height/floors;
        piece(0,y,-D-.48,w*.91,.20,1.05,limestone);
        piece(0,y+.86,-D-.94,w*.91,.075,.06,iron);
        for(let x=-W*.9;x<W*.91;x+=.78)piece(x,y+.45,-D-.94,.05,.81,.05,iron);
      }
      for(let b=0;b<bays;b+=2){
        const x=(b+.5)*w/bays-W;
        piece(x,2.74,-D-.55,w/bays*.82,.14,1.2,awning).rotation.x=-.18;
      }
      if(style===0 && Math.sin(cx*.017)>.38){
        const radius=Math.min(3.25,D*.43);
        const drum=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,2.8,28),limestone);
        drum.position.set(W-radius,height+1,D-radius);block.add(drum);
        const dome=new THREE.Mesh(new THREE.SphereGeometry(radius,28,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x73887e,roughness:.82}));
        dome.scale.y=1.28;dome.position.copy(drum.position);dome.position.y+=1.4;block.add(dome);
      }
    }
    // Counterclockwise in the outward-facing direction.
    for (let i = 0; i < 4; i++) {
      const [a, b] = corners[i], [e, f] = corners[(i + 1) % 4];
      const numBays = Math.max(2, Math.round((i % 2 ? depth : w) / (style === 2 ? 3.65 : 3.05)));
      const origin = Math.floor(random() * 4) / 4;
      facades[style].quad(point(a, 0, b), point(e, 0, f), point(e, height, f), point(a, height, b),
        wall, [origin, 0, origin + numBays / 4, floors / 4]);
      // Each corner enters the hillside individually; the window courses stay level.
      const baseA = sampledHeights[i] - ground - 2.2;
      const baseB = sampledHeights[(i+1)%4] - ground - 2.2;
      trim.quad(point(a, baseA, b), point(e, baseB, f), point(e, 0, f), point(a, 0, b), foundations);
      trim.quad(point(a * 1.015, height - .32, b * 1.025), point(e * 1.015, height - .32, f * 1.025),
        point(e * 1.015, height, f * 1.025), point(a * 1.015, height, b * 1.025), stone);
    }
    if(style===1 && inland<310 && Math.abs(cx)<650 && Math.sin(cx*.11)>0){
      // Stepped penthouse with a deep terrace and projecting sunshade.
      const base=point(0,height,0), root=new THREE.Group();
      root.position.set(...base);root.rotation.y=-rotation;group.add(root);
      for(const [width,h,dpth,y,colour] of [[w+.4,.32,depth+.4,0,0xcbbba7],[w*.63,2.9,depth*.56,1.48,0xc7a88c],[w*.7,.35,depth*.69,3.05,0xe4d4bd]]){
        const m=new THREE.Mesh(new THREE.BoxGeometry(width,h,dpth),new THREE.MeshStandardMaterial({color:colour,roughness:.93}));
        m.position.y=y;root.add(m);
      }
    } else if (style === 2) {
      roofSurfaces.quad(point(-W, height, D), point(W, height, D), point(W, height, -D), point(-W, height, -D), stone);
      // Small roof plant rooms and parapets soften the silhouette.
      const size = Math.min(depth, w) * .22;
      const color = new THREE.Color(0xb6ada3);
      trim.quad(point(-size, height, size), point(size, height, size), point(size, height + 1.45, size), point(-size, height + 1.45, size), color);
      trim.quad(point(size, height, size), point(size, height, -size), point(size, height + 1.45, -size), point(size, height + 1.45, size), color);
      trim.quad(point(-size, height + 1.45, size), point(size, height + 1.45, size), point(size, height + 1.45, -size), point(-size, height + 1.45, -size), color);
    } else {
      const ridge = Math.min(D * .42, height * .24), hip = Math.min(W * .78, D * .90);
      const r1 = point(-W + hip, height + ridge, 0), r2 = point(W - hip, height + ridge, 0);
      const a = point(-W - .22, height, D + .24), b = point(W + .22, height, D + .24);
      const c = point(W + .22, height, -D - .24), d = point(-W - .22, height, -D - .24);
      roofSurfaces.quad(a, b, r2, r1, roof);
      roofSurfaces.quad(b, c, r2, r2, roof);
      roofSurfaces.quad(c, d, r1, r2, roof);
      roofSurfaces.quad(d, a, r1, r1, roof);
    }
  }

  // Build the landward streets one block at a time so gardens, frontages
  // and intersections share parcel boundaries.
  const streetSurface=geometryWriter();
  const asphalt=new THREE.Color(0x777773), pavement=new THREE.Color(0xc8ba9e);
  const lawns=[0x879470,0x90996f,0x758766].map(hex=>new THREE.Color(hex));
  function parcel(left,right,front,back,y,color){
    streetSurface.quad([left,y,66-front],[right,y,66-front],[right,y,66-back],[left,y,66-back],color);
  }
  const blocks=[-630,-494,-385,-254,-158,-65,65,167,282,407,516,645];
  const streets=[101,155,225,310];
  for(const inland of streets)parcel(-642,657,inland-3.8,inland+3.8,.085,asphalt);
  for(let k=0;k<blocks.length-1;k++){
    const left=blocks[k], right=blocks[k+1];
    // Cross streets run between the longitudinal roads, with no overlapping surfaces.
    for(const [front,back] of [[61,97.2],[104.8,151.2],[158.8,221.2],[228.8,306.2]]){
      parcel(left-3,left+3,front,back,.085,asphalt);
      if(left<0 && right>0 && front<158)continue;
      const near=front<100, x0=left+4, x1=right-4;
      parcel(x0,x1,front,back,.106,pavement);
      const green=lawns[k%3];
      const landmarkGarden=(left===65 && front===104.8)||(left===-158 && front===158.8);
      const park=landmarkGarden || (!near && (k+Math.round(front))%11===0);
      const gardenStart=park?front+2:front+(back-front)*.60;
      parcel(x0+2,x1-2,gardenStart,back-1,.132,green);
      for(let x=x0+6;x<x1-4;x+=7+random()*6){
        const z=66-gardenStart-2-random()*(back-gardenStart-4);
        if(landmarkGarden && (Math.hypot(x-116,z+52)<14 || Math.hypot(x+96,z+121)<6))continue;
        groves.push([x,z,4+random()*5,random()<.28]);
      }
      if(park)continue;
      let x=x0+3;
      while(x1-x>13){
        const width=Math.min(x1-x-2,9+random()*15);
        const depth=Math.min(11+random()*8,(gardenStart-front)-3);
        const center=x+width/2, setback=2+random()*2;
        const style=Math.floor(random()*3);
        const floors=2+Math.floor(random()*(near?5:4));
        building(center,front+setback+depth/2,width,depth,floors,style);
        x+=width+1.5+random()*1.8;
      }
    }
  }
  // Beyond the central blocks, lanes follow the hillside in gently bent terraces.
  // Sample the same ground as the foundations at each bend in the lane.
  for(let row=0;row<25;row++){
    const coastal=row<8;
    const offset=coastal?70+row*31:340+(row-8)*36;
    const laneDepth=x=>offset+ (coastal?3:10)*Math.sin(x/104+row*.38)
      +(coastal?2:6)*Math.cos(x/196-row*.45);
    for(const [start,end] of coastal?[[-2650,-657],[659,2650]]:[[-2390,2390]]){
      for(let x=start;x<end;){
        const next=Math.min(end,x+24);
        const edge=(at,side)=>{
          const inset=laneDepth(at)+side, z=shoreZ(at)-inset;
          return [at,groundAt(at,z)+.28,z];
        };
        streetSurface.quad(edge(x,-2),edge(next,-2),edge(next,2),edge(x,2),asphalt);
        x=next;
      }
      for(let x=start+15;x<end-18;){
        const w=coastal?10+random()*13:8+random()*11;
        const d=coastal?11+random()*6:8+random()*6;
        const inset=laneDepth(x)+d*.5+4;
        const wooded=!coastal && Math.sin(x/83+row*.81)+Math.cos(row*.64-x/148)>1.04;
        const nearFort=Math.abs(x+135)<37 && Math.abs(inset-406)<35;
        if(!wooded && !nearFort){
          building(x,inset,w,d,coastal?3+Math.floor(random()*4):2+Math.floor(random()*3),Math.floor(random()*3));
        }
        x+=w+(coastal?3:8)+random()*(coastal?4:9);
      }
    }
  }
  streetSurface.make('Courtyard_gardens_and_streets',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98}),group);
  // The paved neighbourhood gives way to scattered Mediterranean woodland.
  for(let cluster=0;cluster<160;cluster++){
    const x=(random()-.5)*2900, inland=335+random()*530;
    for(let j=0;j<15;j++)groves.push([x+(random()-.5)*54,66-inland+(random()-.5)*35,5+random()*6,random()<.2]);
  }
  addLandmarks(group,groundAt);
  // Several branch tips share each spray, leaving holes through the crown.
  const vertices=[],tones=[];
  for(let l=0;l<44;l++){
    const a=random()*Math.PI*2, y=random()*1.7-.85, r=Math.sqrt(1-y*y)*(.55+.35*random());
    const x=r*Math.cos(a),z=r*Math.sin(a);
    for(let k=0;k<12;k++){
      const b=random()*Math.PI*2, dx=Math.cos(b)*.19,dz=Math.sin(b)*.19;
      const h=y+.18*random(), tint=.65+.23*random()+.1*y;
      vertices.push(x,h,z,x+dx-dz*.38,h+.12,z+dz+dx*.38,x+dx*1.8,h+.04,z+dz*1.8);
      for(let j=0;j<3;j++)tones.push(tint*.93,tint,tint*.83);
    }
  }
  const crownGeo=new THREE.BufferGeometry();
  crownGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  crownGeo.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));crownGeo.computeVertexNormals();
  const color = new THREE.Color(), dummy = new THREE.Object3D();
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({roughness:1,vertexColors:true,side:THREE.DoubleSide}), groves.length);
  crowns.name='Pines_and_cypress_on_the_hillside';
  const stems=new THREE.InstancedMesh(new THREE.CylinderGeometry(.8,1,1,5,1,true),
    new THREE.MeshStandardMaterial({color:0x6b5e50,roughness:1}),groves.length);
  stems.name='Hillside_trunks';
  for(const [i,[x,z,height,spire]] of groves.entries()){
    const breadth=height*(spire ? .19 : .57),depth=height*(spire ? .52 : .31);
    const soil=groundAt(x,z), stemHeight=height-depth;
    dummy.position.set(x,soil+stemHeight*.5-.18,z);
    dummy.rotation.set(0,0,0);dummy.scale.set(height*.030,stemHeight+.5,height*.030);dummy.updateMatrix();
    stems.setMatrixAt(i,dummy.matrix);
    dummy.position.set(x,soil+height-depth*.8,z);
    dummy.rotation.set(random()*.11,random()*Math.PI,random()*.13);
    dummy.scale.set(breadth,depth,breadth*(.75+random()*.36));dummy.updateMatrix();
    crowns.setMatrixAt(i,dummy.matrix);
    color.setHex(spire ? 0x334d3c : 0x4e644c).multiplyScalar(.76+.38*random());
    crowns.setColorAt(i,color);
  }
  crowns.receiveShadow=true;
  group.add(crowns,stems);
  const solid = new THREE.MeshStandardMaterial({roughness: .89, vertexColors: true, side: THREE.DoubleSide});
  roofSurfaces.make('Terracotta_roofscapes', solid, group);
  trim.make('Cornices_and_parapets', solid, group);
  for (let style = 0; style < 3; style++) {
    facades[style].make('Seafront_streets_' + style, new THREE.MeshStandardMaterial({
      vertexColors: true, map: facadeTexture(style, random), roughness: .88,
    }), group);
  }
}
