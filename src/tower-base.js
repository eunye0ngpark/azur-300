import * as THREE from 'three';

// Street-level setting around the residence. Objects are individual so the
// entrance retains the small irregularities of an occupied city block.
export function addTowerBase(group, random) {
  const mat = (color, roughness=.86) => new THREE.MeshStandardMaterial({color,roughness});
  const paving=mat(0xb9b6ac), stone=mat(0xd5d0c3), bronze=mat(0x62645e,.52);
  const leaf=mat(0x526d4e), darkLeaf=mat(0x3f604c), wood=mat(0x967765);
  const rubber=mat(0x30363b), bright=mat(0xe7e5d9);
  const cube=new THREE.BoxGeometry(1,1,1), sphere=new THREE.IcosahedronGeometry(1,1);
  const cylinder=new THREE.CylinderGeometry(1,1,1,10);
  let count=0;
  function mesh(name,geo,material,x,y,z,sx=1,sy=1,sz=1){
    const o=new THREE.Mesh(geo,material);o.name=`Tower_base_${++count}_${name}`;
    o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;group.add(o);return o;
  }
  // The modeled tower used to end in empty space behind and beside its lobby.
  // Keep the city block above the inland terrain and stop it at the street.
  // Its old top was only 1 cm from the terrain and extended under the coast
  // road: both overlaps produced large moving patches from the exterior view.
  mesh('urban_block',cube,paving,0,-.04,-40,220,.16,80);
  // Exact footprint at ground level ties the core to its cast shadow.
  mesh('tower_footprint_apron',cube,mat(0x8b8982),0,.06,-6,25.35,.04,12.35);
  for(let x=-55;x<=55;x+=5.5)for(let z=-49;z<=3;z+=5.5){
    if(Math.abs(x)<15&&z>-1)continue;
    mesh('paving_joint',cube,stone,x,.057,z,5.36,.012,.025);
  }
  for(const side of [-1,1]){
    mesh('entrance_sidewalk',cube,side===1?stone:paving,side*19,.035,3.8,9,.09,8);
    for(let i=0;i<12;i++){
      const z=-44+i*4.35,x=side*(19.2+(i%3)*.36);
      mesh('planter',cube,stone,x,.34,z,1.06,.66,1.06);
      mesh('planter_soil',cube,wood,x,.675,z,.88,.03,.88);
      for(let branch=0;branch<3;branch++){
        const dx=(branch-1)*.24;
        mesh('shrub',sphere,branch===1?darkLeaf:leaf,x+dx,1.13+random()*.18,z+(random()-.5)*.32,.43,.65,.43);
      }
    }
    for(let i=0;i<6;i++){
      const z=-39+i*7.2,x=side*24.0;
      mesh('bench_seat',cube,wood,x,.48,z,2.1,.11,.54);
      mesh('bench_back',cube,wood,x,.80,z-.28,2.1,.60,.10);
      for(const dx of [-.79,.79])mesh('bench_leg',cube,bronze,x+dx,.25,z,.065,.48,.50);
    }
    for(let i=0;i<9;i++){
      const x=side*(16.8+i*.13),z=-46+i*5.5;
      mesh('bollard',cylinder,bronze,x,.44,z,.10,.88,.10);
      mesh('bollard_cap',sphere,bright,x,.90,z,.11,.08,.11);
    }
    for(let i=0;i<5;i++){
      const z=-41+i*10.0,x=side*30;
      mesh('streetlamp_pole',cylinder,bronze,x,2.6,z,.062,5.2,.062);
      mesh('streetlamp_globe',sphere,bright,x,5.25,z,.22,.22,.22);
    }
    for(let i=0;i<5;i++){
      const x=side*(35+i*2.8),z=-7-(i%2)*1.3;
      for(const dz of [-.44,.44]){
        const wheel=mesh('bicycle_wheel',new THREE.TorusGeometry(.37,.035,5,12),rubber,x,.39,z+dz);
        wheel.rotation.y=Math.PI/2;
      }
      const frame=mesh('bicycle_frame',cube,bronze,x,.51,z,.07,.08,1.0);
      frame.rotation.x=.42;
      mesh('bicycle_handlebar',cube,bronze,x,.82,z-.36,.62,.045,.045);
    }
  }
  // Build porous crowns from sprays of leaves around branching limbs.
  const foliage=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});
  const sprays=Array.from({length:5},()=>{
    const points=[],colors=[];
    for(let k=0;k<230;k++){
      const angle=random()*Math.PI*2, y=random()*2-1, radial=Math.sqrt(1-y*y);
      const radius=.58+.42*random(), cx=Math.cos(angle)*radial*radius, cz=Math.sin(angle)*radial*radius;
      const tint=new THREE.Color().setHSL(.204+random()*.055,.20+random()*.16,.19+.095*(y+1)+random()*.07);
      for(let j=0;j<6;j++){
        const a=angle+j*2.4,dx=Math.cos(a)*.13,dz=Math.sin(a)*.13;
        const h=y*radius+random()*.13;
        points.push(cx,h,cz,cx+dx-dz*.42,h+.04,cz+dz+dx*.42,cx+dx*2.15,h+.12,cz+dz*2.15);
        for(let v=0;v<3;v++)colors.push(tint.r,tint.g,tint.b);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
  });
  function streetTree(x,z,size){
    const height=size*(1.7+random()*.25);
    mesh('bark',cylinder,wood,x,height/2,z,.075*size,height,.084*size);
    const turn=random()*6.28;
    for(let j=0;j<7;j++){
      const a=turn+j*2.4, reach=size*(.28+.45*random()),dx=Math.cos(a)*reach,dz=Math.sin(a)*reach;
      const start=height*(.49+random()*.35),end=height+size*(.10+random()*.47);
      const limb=new THREE.Vector3(dx,end-start,dz);
      const branch=mesh('limb',cylinder,wood,x+dx/2,(start+end)/2,z+dz/2,size*.039,limb.length(),size*.039);
      branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),limb.normalize());
      mesh('leaf_spray',sprays[j%5],foliage,x+dx,end,z+dz,size*.82,size*(.66+random()*.35),size*.79).rotation.y=a;
    }
  }
  // A pair of planted rows gives the empty block a readable street scale.
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const x=side*(36.5+(i%2)*2.5+random()*.9),z=-44+i*7.1+(random()-.5)*1.5;
    mesh('tree_pit',cube,stone,x,.045,z,2.65,.10,2.65);
    streetTree(x,z,2.1+random()*.65);
  }
  // Legible blocks of landscaping and parking, visible from the aerial view.
  const grass=mat(0x647c57), soil=mat(0x796b5b), carPaint=[mat(0xe9e5dc),mat(0x476171),mat(0xb88b72),mat(0x737879)];
  for(const side of [-1,1]){
    const x=side*25;
    mesh('garden_border',cube,stone,x,.025,-27,13,.12,38);
    mesh('garden_lawn',cube,grass,x,.105,-27,11.8,.06,36.5);
    for(let i=0;i<15;i++){
      const px=x+side*((i%3)-1)*2.7+(random()-.5)*.65,pz=-42+Math.floor(i/3)*7.2+(random()-.5)*1.0;
      mesh('garden_soil',cylinder,soil,px,.15,pz,.68,.04,.68);
      streetTree(px,pz,1.18+random()*.54);
    }
    for(let i=0;i<8;i++){
      const pz=-43+i*5.0,px=side*34;
      mesh('parking_bay',cube,stone,px,.062,pz,4.6,.016,.075);
      if(i%2===0){
        const paint=carPaint[(i+(side>0?0:1))%carPaint.length];
        mesh('parked_car_body',cube,paint,px,.56,pz+1.55,1.88,.55,3.65);
        mesh('parked_car_cabin',cube,mat(0x7899a5,.35),px,1.03,pz+1.55,1.54,.48,1.8);
        for(const dx of [-.87,.87])for(const dz of [-1.08,1.08])
          mesh('parked_car_wheel',cylinder,rubber,px+dx,.34,pz+1.55+dz,.23,.16,.23).rotation.z=Math.PI/2;
      }
    }
  }
  // Café corner and wayfinding give the tower entrance a clear destination.
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=side*(7+i*2.9),z=6.5;
    mesh('cafe_table',cylinder,stone,x,.74,z,.78,.09,.78);
    mesh('cafe_pedestal',cylinder,bronze,x,.39,z,.08,.66,.08);
    for(const dx of [-1.15,1.15]){
      mesh('cafe_chair',cube,wood,x+dx,.45,z,.58,.12,.54);
      mesh('cafe_chair_back',cube,wood,x+dx,.78,z+.27,.58,.55,.08);
    }
  }
  mesh('entrance_canopy_sign',cube,bright,0,3.27,2.7,5.4,.055,.38);
  // Entry address and door hardware make the ground floor read as occupied.
  mesh('address_panel',cube,bronze,-3.5,1.66,.19,.48,.76,.08);
  mesh('address_17',cube,bright,-3.5,1.76,.245,.25,.06,.01);
  for(const x of [-2.5,2.5])mesh('door_pull',cube,bronze,x,1.35,.27,.055,.65,.08);
  group.userData.towerBaseDetailCount=count;
}
