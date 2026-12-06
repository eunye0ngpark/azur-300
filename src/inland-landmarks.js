import * as THREE from 'three';

export function addLandmarks(group, ground) {
  const stone=new THREE.MeshStandardMaterial({color:0xc5af90,roughness:.96});
  const trim=new THREE.MeshStandardMaterial({color:0xe1d0b1,roughness:.9});
  const tile=new THREE.MeshStandardMaterial({color:0x9e5541,roughness:.91});
  const recess=new THREE.MeshStandardMaterial({color:0x554d42,roughness:1});
  function site(x,z){
    const root=new THREE.Group();root.position.set(x,ground(x,z),z);group.add(root);return root;
  }
  function part(root,geometry,material,x,y,z){
    const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);root.add(m);return m;
  }
  function box(root,x,y,z,w,h,d,m=stone){return part(root,new THREE.BoxGeometry(w,h,d),m,x,y,z);}
  // A terraced belvedere carries the keep above the inland woodland.
  const fort=site(-135,-340);
  box(fort,0,-2,0,44,10,35);box(fort,0,8,0,31,12,23);
  for(const x of [-15,15])for(const z of [-11,11]){
    part(fort,new THREE.CylinderGeometry(3.4,4,19,20),stone,x,9,z);
    part(fort,new THREE.ConeGeometry(4.2,5,20),tile,x,21,z);
  }
  box(fort,0,16,-2,13,10,12);
  for(let x=-14;x<=14;x+=3.5)box(fort,x,14.8,11,.95,1.6,1.1);
  for(let x=-11;x<13;x+=5.5)box(fort,x,10,11.56,.8,2.8,.15,recess);
  // A low garden loggia and a separate campanile mark two neighbourhood squares.
  const loggia=site(116,-52);
  box(loggia,0,.4,0,21,.8,10);box(loggia,0,3.6,-3.3,19,6.6,2);
  for(let x=-8.5;x<9;x+=3.4)part(loggia,new THREE.CylinderGeometry(.34,.48,6,16),trim,x,3.6,3.5);
  box(loggia,0,7,0,21,.85,10,trim);
  const pediment=part(loggia,new THREE.ConeGeometry(1,1,4),tile,0,8.5,0);
  pediment.rotation.y=Math.PI/4;pediment.scale.set(15,2.4,7.6);
  const tower=site(-96,-121);
  box(tower,0,9,0,5,18,5);box(tower,0,18,0,6,.8,6,trim);
  for(const x of [-2,2])for(const z of [-2,2])box(tower,x,20,z,.7,4,.7,trim);
  box(tower,0,22,0,5.8,.7,5.8);part(tower,new THREE.ConeGeometry(4,6,4),tile,0,25,0).rotation.y=Math.PI/4;
}
