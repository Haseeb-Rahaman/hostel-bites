'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './park-ride.css';

type Season = 'spring' | 'fall';

interface FoliageGroup {
  mesh: THREE.InstancedMesh;
  colourIndices: number[];
  cone?: boolean;
}

interface SectionUserData {
  treeLeaves: FoliageGroup[];
  bushes: FoliageGroup;
  grasses: THREE.InstancedMesh;
  stems: THREE.InstancedMesh;
  petals: THREE.InstancedMesh;
  fallenLeaves: THREE.InstancedMesh;
}

export function ParkRideCanvas({
  fullScreen = false,
  backHref,
}: {
  fullScreen?: boolean;
  backHref?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const applySeasonRef = useRef<(season: Season) => void>(() => {});
  const [season, setSeason] = useState<Season>('spring');
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const width = container.clientWidth > 10 ? container.clientWidth : 480;
    const height = container.clientHeight > 10 ? container.clientHeight : 260;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      void Promise.resolve().then(() => setWebglError(true));
      return;
    }

    const scene = new THREE.Scene();
    const background = new THREE.Color(0xdce9df);
    scene.background = background;
    scene.fog = new THREE.Fog(0xdce9df, 55, 135);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 250);
    const cameraFraming = Math.tan(THREE.MathUtils.degToRad(35) / 2);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(cameraFraming / Math.min(camera.aspect, 1)));
    camera.updateProjectionMatrix();
    camera.position.set(9, 9, 24);

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 11;
    controls.maxDistance = 52;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;

    const hemisphere = new THREE.HemisphereLight(0xf1f7ff, 0x7c885b, 2.25);
    scene.add(hemisphere);
    const sun = new THREE.DirectionalLight(0xfff0d5, 2.4);
    sun.position.set(-8, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 55;
    sun.shadow.normalBias = 0.035;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.48, metalness: 0.15 });
    const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x202020, roughness: 0.72, metalness: 0.05 });
    const rimMaterial = new THREE.MeshStandardMaterial({ color: 0xbfc2c5, roughness: 0.28, metalness: 0.8 });
    const spokeMaterial = new THREE.MeshStandardMaterial({ color: 0x9ea3a6, roughness: 0.34, metalness: 0.76 });
    const cupMaterial = new THREE.MeshStandardMaterial({
      color: 0xf5f5f5,
      roughness: 0.34,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const limbMaterial = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.74 });
    const faceMaterial = new THREE.MeshStandardMaterial({ color: 0x202020, roughness: 0.65 });
    const pedalMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.62, metalness: 0.18 });
    const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x8ca76b, roughness: 0.96 });
    const shoulderMaterial = new THREE.MeshStandardMaterial({ color: 0xb8b58a, roughness: 1 });

    const up = new THREE.Vector3(0, 1, 0);
    const rodGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);

    const vec = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

    function setRod(rod: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
      const direction = b.clone().sub(a);
      const length = direction.length();
      rod.position.copy(a).add(b).multiplyScalar(0.5);
      rod.scale.set(radius, length, radius);
      if (length > 0.0001) {
        rod.quaternion.setFromUnitVectors(up, direction.normalize());
      }
    }

    function createRod(material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
      const rod = new THREE.Mesh(rodGeometry, material);
      setRod(rod, a, b, radius);
      return rod;
    }

    function getJoint(a: THREE.Vector3, b: THREE.Vector3, lengthA: number, lengthB: number, bend = 1) {
      const direction = b.clone().sub(a);
      const distance = Math.max(direction.length(), 0.0001);
      direction.normalize();
      const along = (lengthA * lengthA - lengthB * lengthB + distance * distance) / (2 * distance);
      const h = Math.sqrt(Math.max(lengthA * lengthA - along * along, 0));
      const base = a.clone().addScaledVector(direction, along);
      const perpendicular = new THREE.Vector3(-direction.y, direction.x, 0);
      if (perpendicular.lengthSq() < 0.0001) perpendicular.set(1, 0, 0);
      perpendicular.normalize();
      return base.addScaledVector(perpendicular, h * bend);
    }

    function createGroundTexture() {
      const texCanvas = document.createElement('canvas');
      texCanvas.width = 1024;
      texCanvas.height = 512;
      const ctx = texCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#d9c9aa';
        ctx.fillRect(0, 0, texCanvas.width, texCanvas.height);

        const gravelColours = ['#bcae91', '#cbbc9e', '#e8dcc2', '#f0e3c9'];
        for (let i = 0; i < 18000; i++) {
          const x = Math.random() * texCanvas.width;
          const y = Math.random() * texCanvas.height;
          const radius = 0.4 + Math.random() * 1.5;
          ctx.fillStyle = gravelColours[i % gravelColours.length];
          ctx.beginPath();
          ctx.ellipse(x, y, radius, radius * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const edgeShade = ctx.createLinearGradient(0, 0, 0, texCanvas.height);
        edgeShade.addColorStop(0, 'rgba(100, 91, 62, 0.18)');
        edgeShade.addColorStop(0.12, 'rgba(100, 91, 62, 0)');
        edgeShade.addColorStop(0.88, 'rgba(100, 91, 62, 0)');
        edgeShade.addColorStop(1, 'rgba(100, 91, 62, 0.18)');
        ctx.fillStyle = edgeShade;
        ctx.fillRect(0, 0, texCanvas.width, texCanvas.height);
      }

      const texture = new THREE.CanvasTexture(texCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.repeat.set(48, 1);
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return texture;
    }

    // Bike
    const bike = new THREE.Group();
    scene.add(bike);

    const wheelRadius = 1.85;
    const tireRadius = 0.13;
    const rearWheelX = -2.35;
    const frontWheelX = 2.55;
    const wheelHubDepth = 0.64;

    function createWheel(x: number) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0, 0);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, tireRadius, 14, 64), tireMaterial);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius - 0.17, 0.035, 10, 64), rimMaterial);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, wheelHubDepth, 16), rimMaterial);
      hub.rotation.x = Math.PI / 2;
      wheel.add(tire, rim, hub);

      const spokeRadius = wheelRadius - 0.22;
      const spokeCount = 8;
      for (let i = 0; i < spokeCount; i++) {
        const angle = (i / spokeCount) * Math.PI * 2;
        wheel.add(
          createRod(
            spokeMaterial,
            vec(0, 0, 0),
            vec(Math.cos(angle) * spokeRadius, Math.sin(angle) * spokeRadius, 0),
            0.016
          )
        );
      }
      return wheel;
    }

    const rearWheel = createWheel(rearWheelX);
    const frontWheel = createWheel(frontWheelX);
    bike.add(rearWheel, frontWheel);

    // Ground
    const groundHeight = 0.28;
    const groundTop = -(wheelRadius + tireRadius);
    const groundTexture = createGroundTexture();
    const pathWidth = 384;
    const pathDepth = 5.8;

    const ground = new THREE.Mesh(new THREE.BoxGeometry(pathWidth, groundHeight, 384), groundMaterial);
    ground.position.set(0, groundTop - groundHeight / 2 - 0.025, 0);
    ground.receiveShadow = true;

    const pathShoulder = new THREE.Mesh(new THREE.PlaneGeometry(pathWidth, pathDepth + 0.36), shoulderMaterial);
    pathShoulder.rotation.x = -Math.PI / 2;
    pathShoulder.position.y = groundTop - 0.012;
    pathShoulder.receiveShadow = true;

    const groundSurfaceMaterial = new THREE.MeshStandardMaterial({ map: groundTexture, roughness: 0.95 });
    const groundSurface = new THREE.Mesh(new THREE.PlaneGeometry(pathWidth, pathDepth), groundSurfaceMaterial);
    groundSurface.rotation.x = -Math.PI / 2;
    groundSurface.position.y = groundTop;
    groundSurface.receiveShadow = true;
    scene.add(ground, pathShoulder, groundSurface);

    // Park materials and shared geometry
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x76533c, roughness: 0.96 });
    const leafMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const grassMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    const flowerMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0xa5a294, roughness: 1 });
    const fallenLeafMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      side: THREE.DoubleSide,
    });

    const fallenLeafGeometry = new THREE.CircleGeometry(1, 5);
    const trunkGeometry = new THREE.CylinderGeometry(0.72, 1, 1, 9);
    const leafGeometry = new THREE.IcosahedronGeometry(1, 2);
    const coneGeometry = new THREE.ConeGeometry(1, 1, 12, 4);
    const coneVertices = coneGeometry.attributes.position;

    for (let i = 0; i < coneVertices.count; i++) {
      const cx = coneVertices.getX(i);
      const cy = coneVertices.getY(i);
      const cz = coneVertices.getZ(i);
      const angle = Math.atan2(cz, cx);
      const edge = 1 + Math.sin(angle * 3 + cy * 4) * 0.12 + Math.cos(angle * 5 - cy * 3) * 0.07;
      const bend = (cy + 0.5) * (cy + 0.5);
      coneVertices.setXYZ(i, cx * edge + bend * 0.045, cy, cz * edge - bend * 0.03);
    }
    coneGeometry.computeVertexNormals();

    const bushGeometry = new THREE.IcosahedronGeometry(1, 1);
    const grassGeometry = new THREE.ConeGeometry(0.045, 1, 3);
    const flowerGeometry = new THREE.SphereGeometry(1, 8, 6);
    const stoneGeometry = new THREE.IcosahedronGeometry(1, 0);

    const leafColours = [0x5c824c, 0x6e9353, 0x80a05b, 0x91ad68];
    const bushColours = [0x4e784b, 0x648a52, 0x799953];
    const fallLeafColours = [0xb86231, 0xdba04a, 0xa34c32, 0xe5b956];
    const fallBushColours = [0x9b663d, 0xb38b46, 0xbc743e];
    const coneColours = [0x3e6754, 0x54784e, 0x6a8c56];
    const fallConeColours = [0xa34c32, 0xcf7938, 0xe5b956];
    const treeBands = [12, 26, 45, 68, 92, 114, 135];
    const flowerColours = [0xf6e4a6, 0xf4eee0, 0xd99eaa];

    const parkSections: THREE.Group[] = [];
    const sectionLength = 32;
    const sectionCount = 12;
    const parkLength = sectionLength * sectionCount;
    const parkTransform = new THREE.Object3D();
    const parkColour = new THREE.Color();

    for (let i = 0; i < sectionCount; i++) {
      const section = new THREE.Group();
      section.position.x = i * sectionLength - parkLength / 2;
      scene.add(section);
      parkSections.push(section);

      const treeLeaves: SectionUserData['treeLeaves'] = [];
      const treePositions: Array<{ x: number; z: number; radius: number }> = [];

      for (let band = 0; band < treeBands.length - 1; band++) {
        const treeCount =
          band === 0 ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 3);
        const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount * 3);
        const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, treeCount * 6);
        const cones = new THREE.InstancedMesh(coneGeometry, leafMaterial, treeCount * 3);
        trunks.castShadow = band < 2;
        trunks.receiveShadow = true;
        leaves.castShadow = band < 2;
        leaves.receiveShadow = true;
        cones.castShadow = band < 2;
        cones.receiveShadow = true;
        const leafColourIndices: number[] = [];
        const coneColourIndices: number[] = [];
        let leafIndex = 0;
        let coneIndex = 0;
        const sideOffset = Math.random() < 0.5 ? 0 : 1;

        for (let j = 0; j < treeCount; j++) {
          const side = (j + sideOffset) % 2 === 0 ? -1 : 1;
          const isCone = (i + band + j) % 5 === 0;
          const large = band > 1 && Math.random() < 0.3;
          const treeHeight =
            band === 0
              ? 4.8 + Math.random() * 1.5
              : large
                ? 11.5 + Math.random() * 7.5
                : 6 + Math.random() * 5.5;
          const crownRadius = treeHeight * (isCone ? 0.2 + Math.random() * 0.04 : 0.23 + Math.random() * 0.055);
          const radius = crownRadius * (isCone ? 1 : 1.4);
          let tx = 0;
          let tz = 0;

          for (let attempt = 0; attempt < 30; attempt++) {
            tx = Math.random() * sectionLength;
            tz = side * (treeBands[band] + Math.random() * (treeBands[band + 1] - treeBands[band]));
            let clear = true;
            for (const position of treePositions) {
              const dx = tx - position.x;
              const dz = tz - position.z;
              const spacing = radius + position.radius + 1.5;
              if (dx * dx + dz * dz < spacing * spacing) {
                clear = false;
                break;
              }
            }
            if (clear) break;
          }
          treePositions.push({ x: tx, z: tz, radius });

          parkTransform.position.set(tx, groundTop + treeHeight * 0.29, tz);
          parkTransform.rotation.set(0, 0, Math.sin(j + i) * 0.035);
          parkTransform.scale.set(treeHeight * 0.036, treeHeight * 0.58, treeHeight * 0.036);
          parkTransform.updateMatrix();
          trunks.setMatrixAt(j * 3, parkTransform.matrix);

          for (let k = 0; k < 2; k++) {
            const branchDirection = new THREE.Vector3(k === 0 ? -0.55 : 0.55, 1, 0.25);
            parkTransform.position.set(tx + (k === 0 ? -0.24 : 0.24), groundTop + treeHeight * 0.51, tz);
            parkTransform.quaternion.setFromUnitVectors(up, branchDirection.normalize());
            parkTransform.scale.set(treeHeight * 0.017, treeHeight * 0.28, treeHeight * 0.017);
            parkTransform.updateMatrix();
            trunks.setMatrixAt(j * 3 + k + 1, parkTransform.matrix);
          }

          if (isCone) {
            const leanX = (Math.random() - 0.5) * 0.09;
            const leanZ = (Math.random() - 0.5) * 0.09;
            const crownYaw = Math.random() * Math.PI * 2;
            for (let k = 0; k < 3; k++) {
              const crownY = [0.43, 0.6, 0.76][k] + (Math.random() - 0.5) * 0.026;
              const crownHeight = [0.52, 0.46, 0.44][k];
              const crownWidth = crownRadius * (1 - k * 0.2);
              parkTransform.position.set(
                tx - treeHeight * crownY * Math.sin(leanZ) + (Math.random() - 0.5) * crownRadius * 0.16,
                groundTop + treeHeight * crownY,
                tz + treeHeight * crownY * Math.sin(leanX) + (Math.random() - 0.5) * crownRadius * 0.16
              );
              parkTransform.rotation.set(
                leanX + (Math.random() - 0.5) * 0.045,
                crownYaw + k * 0.25,
                leanZ + (Math.random() - 0.5) * 0.045
              );
              parkTransform.scale.set(
                crownWidth * (0.9 + Math.random() * 0.2),
                treeHeight * crownHeight * (0.92 + Math.random() * 0.16),
                crownWidth * (0.88 + Math.random() * 0.2)
              );
              parkTransform.updateMatrix();
              cones.setMatrixAt(coneIndex * 3 + k, parkTransform.matrix);
              const colourIndex = (i + j + band + k) % coneColours.length;
              coneColourIndices.push(colourIndex);
              parkColour.setHex(coneColours[colourIndex]);
              cones.setColorAt(coneIndex * 3 + k, parkColour);
            }
            coneIndex++;
          } else {
            for (let k = 0; k < 6; k++) {
              const angle = (k / 5) * Math.PI * 2 + j;
              const centre = k === 5;
              parkTransform.position.set(
                tx + (centre ? 0 : Math.cos(angle) * crownRadius * 0.55),
                groundTop + treeHeight * (centre ? 0.78 : 0.65 + (k % 2) * 0.06),
                tz + (centre ? 0 : Math.sin(angle) * crownRadius * 0.48)
              );
              parkTransform.rotation.set(k * 0.24, j + k * 0.8, k * 0.16);
              parkTransform.scale.set(
                crownRadius * (centre ? 0.94 : 0.8),
                crownRadius * (centre ? 1.05 : 0.86),
                crownRadius * 0.82
              );
              parkTransform.updateMatrix();
              leaves.setMatrixAt(leafIndex * 6 + k, parkTransform.matrix);
              const colourIndex = (i + j + band + (k % 2)) % leafColours.length;
              leafColourIndices.push(colourIndex);
              parkColour.setHex(leafColours[colourIndex]);
              leaves.setColorAt(leafIndex * 6 + k, parkColour);
            }
            leafIndex++;
          }
        }

        section.add(trunks);
        leaves.count = leafIndex * 6;
        cones.count = coneIndex * 3;

        if (leaves.count > 0) {
          section.add(leaves);
          treeLeaves.push({ mesh: leaves, colourIndices: leafColourIndices });
        }
        if (cones.count > 0) {
          section.add(cones);
          treeLeaves.push({ mesh: cones, colourIndices: coneColourIndices, cone: true });
        }
      }

      const bushes = new THREE.InstancedMesh(bushGeometry, leafMaterial, 336);
      bushes.castShadow = true;
      bushes.receiveShadow = true;
      section.add(bushes);
      const bushColourIndices: number[] = [];

      for (let j = 0; j < 112; j++) {
        const side = j % 2 === 0 ? -1 : 1;
        const bx = j < 28 ? Math.floor(j / 2) * 2.4 + Math.sin(j * 7 + i) * 0.65 : Math.random() * sectionLength;
        const bz = j < 28 ? side * (4.6 + (j % 4) * 0.65) : side * (16 + Math.random() * 110);
        const size = j < 28 ? 0.38 + (j % 5) * 0.085 : 0.4 + Math.random() * 0.65;

        for (let k = 0; k < 3; k++) {
          parkTransform.position.set(bx + (k - 1) * size * 0.7, groundTop + size * 0.5, bz + Math.sin(k * 2) * 0.25);
          parkTransform.rotation.set(0.2, j + k, 0.1);
          parkTransform.scale.set(size * 1.1, size * (k === 1 ? 1 : 0.76), size * 0.9);
          parkTransform.updateMatrix();
          bushes.setMatrixAt(j * 3 + k, parkTransform.matrix);
          const colourIndex = (j + k + i) % bushColours.length;
          bushColourIndices.push(colourIndex);
          parkColour.setHex(bushColours[colourIndex]);
          bushes.setColorAt(j * 3 + k, parkColour);
        }
      }

      const grasses = new THREE.InstancedMesh(grassGeometry, grassMaterial, 360);
      section.add(grasses);
      for (let j = 0; j < 120; j++) {
        const side = j % 2 === 0 ? -1 : 1;
        const gx = (j * 2.718 + i * 0.7) % sectionLength;
        const gz = side * (3.16 + (j % 9) * 0.22);
        for (let k = 0; k < 3; k++) {
          const gHeight = 0.14 + (j % 4) * 0.035 + k * 0.025;
          parkTransform.position.set(gx + (k - 1) * 0.07, groundTop + gHeight / 2 - 0.02, gz);
          parkTransform.rotation.set(0.1, j, (k - 1) * 0.28);
          parkTransform.scale.set(0.7, gHeight, 0.7);
          parkTransform.updateMatrix();
          grasses.setMatrixAt(j * 3 + k, parkTransform.matrix);
          parkColour.setHex(j % 3 === 0 ? 0xa5b56e : 0x66894d);
          grasses.setColorAt(j * 3 + k, parkColour);
        }
      }

      const stems = new THREE.InstancedMesh(trunkGeometry, grassMaterial, 48);
      const petals = new THREE.InstancedMesh(flowerGeometry, flowerMaterial, 288);
      section.add(stems, petals);
      for (let j = 0; j < 48; j++) {
        const side = j % 2 === 0 ? -1 : 1;
        const patch = Math.floor(j / 8);
        const fx = patch * 5.3 + 1.8 + Math.sin(j * 2.4 + i) * 0.75;
        const fz = side * (3.7 + (j % 4) * 0.25);
        const fHeight = 0.24 + (j % 3) * 0.055;
        parkTransform.position.set(fx, groundTop + fHeight / 2, fz);
        parkTransform.rotation.set(0, 0, 0.08);
        parkTransform.scale.set(0.012, fHeight, 0.012);
        parkTransform.updateMatrix();
        stems.setMatrixAt(j, parkTransform.matrix);
        parkColour.setHex(0x608046);
        stems.setColorAt(j, parkColour);

        for (let k = 0; k < 6; k++) {
          const centre = k === 5;
          const angle = (k / 5) * Math.PI * 2;
          parkTransform.position.set(
            fx + (centre ? 0 : Math.cos(angle) * 0.061),
            groundTop + fHeight + (centre ? 0.014 : 0),
            fz + (centre ? 0 : Math.sin(angle) * 0.061)
          );
          parkTransform.rotation.set(0, -angle, 0);
          parkTransform.scale.set(centre ? 0.035 : 0.055, centre ? 0.026 : 0.018, centre ? 0.035 : 0.034);
          parkTransform.updateMatrix();
          petals.setMatrixAt(j * 6 + k, parkTransform.matrix);
          parkColour.setHex(centre ? 0xe4b857 : flowerColours[patch % flowerColours.length]);
          petals.setColorAt(j * 6 + k, parkColour);
        }
      }

      const fallenLeaves = new THREE.InstancedMesh(fallenLeafGeometry, fallenLeafMaterial, 240);
      fallenLeaves.visible = false;
      fallenLeaves.receiveShadow = true;
      section.add(fallenLeaves);
      for (let j = 0; j < 240; j++) {
        const side = j % 2 === 0 ? -1 : 1;
        const size = 0.055 + (j % 5) * 0.014;
        parkTransform.position.set(
          (j * 1.618 + i * 0.75) % sectionLength,
          groundTop + 0.008,
          side * (2.25 + (j % 23) * 0.32)
        );
        parkTransform.rotation.set(-Math.PI / 2, 0, j * 2.4 + i);
        parkTransform.scale.set(size * 0.75, size * 1.4, 1);
        parkTransform.updateMatrix();
        fallenLeaves.setMatrixAt(j, parkTransform.matrix);
        parkColour.setHex(fallLeafColours[(j + i) % fallLeafColours.length]);
        fallenLeaves.setColorAt(j, parkColour);
      }

      const stones = new THREE.InstancedMesh(stoneGeometry, stoneMaterial, 24);
      stones.receiveShadow = true;
      section.add(stones);
      for (let j = 0; j < 24; j++) {
        const side = j % 2 === 0 ? -1 : 1;
        const size = 0.06 + (j % 4) * 0.018;
        parkTransform.position.set(
          (j * 3.31 + i) % sectionLength,
          groundTop + size * 0.25,
          side * (3.04 + (j % 3) * 0.09)
        );
        parkTransform.rotation.set(j, j * 0.4, 0.2);
        parkTransform.scale.set(size * 1.6, size * 0.7, size);
        parkTransform.updateMatrix();
        stones.setMatrixAt(j, parkTransform.matrix);
      }

      const sectionData: SectionUserData = {
        treeLeaves,
        bushes: { mesh: bushes, colourIndices: bushColourIndices },
        grasses,
        stems,
        petals,
        fallenLeaves,
      };
      section.userData = sectionData;
    }

    applySeasonRef.current = (nextSeason: Season) => {
      const isFall = nextSeason === 'fall';
      const treeColours = isFall ? fallLeafColours : leafColours;
      const shrubColours = isFall ? fallBushColours : bushColours;
      background.setHex(isFall ? 0xeee0cb : 0xdce9df);
      if (scene.fog) scene.fog.color.copy(background);
      groundMaterial.color.setHex(isFall ? 0xb4a06a : 0x8ca76b);
      groundSurfaceMaterial.color.setHex(isFall ? 0xf0dab5 : 0xffffff);
      shoulderMaterial.color.setHex(isFall ? 0xb5a17c : 0xb8b58a);
      hemisphere.color.setHex(isFall ? 0xfff1db : 0xf1f7ff);
      hemisphere.groundColor.setHex(isFall ? 0x988057 : 0x7c885b);
      sun.color.setHex(isFall ? 0xffe3bd : 0xfff0d5);

      for (const section of parkSections) {
        const sd = section.userData as SectionUserData;
        for (const leaves of sd.treeLeaves) {
          const colours = leaves.cone ? (isFall ? fallConeColours : coneColours) : treeColours;
          for (let j = 0; j < leaves.mesh.count; j++) {
            parkColour.setHex(colours[leaves.colourIndices[j]]);
            leaves.mesh.setColorAt(j, parkColour);
          }
          if (leaves.mesh.instanceColor) leaves.mesh.instanceColor.needsUpdate = true;
        }

        for (let j = 0; j < sd.bushes.mesh.count; j++) {
          parkColour.setHex(shrubColours[sd.bushes.colourIndices[j]]);
          sd.bushes.mesh.setColorAt(j, parkColour);
        }
        if (sd.bushes.mesh.instanceColor) sd.bushes.mesh.instanceColor.needsUpdate = true;

        for (let j = 0; j < sd.grasses.count; j++) {
          const pale = Math.floor(j / 3) % 3 === 0;
          parkColour.setHex(isFall ? (pale ? 0xc4ad72 : 0x9a9157) : (pale ? 0xa5b56e : 0x66894d));
          sd.grasses.setColorAt(j, parkColour);
        }
        if (sd.grasses.instanceColor) sd.grasses.instanceColor.needsUpdate = true;
        sd.stems.visible = !isFall;
        sd.petals.visible = !isFall;
        sd.fallenLeaves.visible = isFall;
      }
    };

    // Bike geometry
    const rearHub = vec(rearWheelX, 0, 0);
    const frontHub = vec(frontWheelX, 0, 0);
    const crank = vec(-0.1, -0.08, 0);
    const seatCluster = vec(-0.42, 1.42, 0);
    const headBottom = vec(1.02, 1.56, 0);
    const forkCrownCentre = vec(1.36, 2.16, 0);
    const handlebarCentre = vec(1.36, 2.5, 0);
    const handlebarZ = 0.78;
    const rearForkZ = 0.3;
    const frontForkZ = 0.28;
    const crankAxleZ = 0.38;
    const pedalSpindleLength = 0.22;

    bike.add(
      createRod(frameMaterial, seatCluster, forkCrownCentre, 0.065),
      createRod(frameMaterial, headBottom, crank, 0.065),
      createRod(frameMaterial, seatCluster, crank, 0.065),
      createRod(frameMaterial, vec(seatCluster.x, seatCluster.y, rearForkZ * 0.75), vec(rearHub.x, rearHub.y, rearForkZ), 0.052),
      createRod(frameMaterial, vec(seatCluster.x, seatCluster.y, -rearForkZ * 0.75), vec(rearHub.x, rearHub.y, -rearForkZ), 0.052),
      createRod(frameMaterial, vec(crank.x, crank.y, rearForkZ * 0.72), vec(rearHub.x, rearHub.y, rearForkZ), 0.055),
      createRod(frameMaterial, vec(crank.x, crank.y, -rearForkZ * 0.72), vec(rearHub.x, rearHub.y, -rearForkZ), 0.055),
      createRod(frameMaterial, vec(seatCluster.x, seatCluster.y, rearForkZ * 0.75), vec(seatCluster.x, seatCluster.y, -rearForkZ * 0.75), 0.055)
    );

    const nearForkTop = vec(1.5, 2.02, frontForkZ);
    const farForkTop = vec(1.5, 2.02, -frontForkZ);
    bike.add(
      createRod(frameMaterial, nearForkTop, vec(frontHub.x, frontHub.y, frontForkZ), 0.055),
      createRod(frameMaterial, farForkTop, vec(frontHub.x, frontHub.y, -frontForkZ), 0.055)
    );

    const forkCrownCurve = new THREE.CatmullRomCurve3([
      nearForkTop,
      vec(1.43, 2.12, frontForkZ * 0.5),
      forkCrownCentre,
      vec(1.43, 2.12, -frontForkZ * 0.5),
      farForkTop,
    ]);
    bike.add(new THREE.Mesh(new THREE.TubeGeometry(forkCrownCurve, 24, 0.065, 10, false), frameMaterial));

    const forkJointGeometry = new THREE.SphereGeometry(0.075, 16, 12);
    const nearForkJoint = new THREE.Mesh(forkJointGeometry, frameMaterial);
    nearForkJoint.position.copy(nearForkTop);
    const farForkJoint = new THREE.Mesh(forkJointGeometry, frameMaterial);
    farForkJoint.position.copy(farForkTop);
    const crownCentreJoint = new THREE.Mesh(forkJointGeometry, frameMaterial);
    crownCentreJoint.position.copy(forkCrownCentre);
    bike.add(nearForkJoint, farForkJoint, crownCentreJoint);

    bike.add(
      createRod(frameMaterial, headBottom, forkCrownCentre, 0.065),
      createRod(frameMaterial, forkCrownCentre, handlebarCentre, 0.065),
      createRod(frameMaterial, vec(handlebarCentre.x, handlebarCentre.y, -handlebarZ), vec(handlebarCentre.x, handlebarCentre.y, handlebarZ), 0.065)
    );

    const gripGeometry = new THREE.CylinderGeometry(0.085, 0.085, 0.28, 12);
    const nearGrip = new THREE.Mesh(gripGeometry, pedalMaterial);
    nearGrip.position.set(handlebarCentre.x, handlebarCentre.y, handlebarZ);
    nearGrip.rotation.x = Math.PI / 2;
    const farGrip = nearGrip.clone();
    farGrip.position.z = -handlebarZ;
    bike.add(nearGrip, farGrip);

    const seatPosition = vec(-0.52, 2.04, 0);
    bike.add(createRod(frameMaterial, seatCluster, seatPosition, 0.055));
    const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.72, 4, 12), frameMaterial);
    seat.position.copy(seatPosition);
    seat.rotation.z = Math.PI / 2;
    seat.scale.set(0.72, 1, 1.28);
    bike.add(seat);

    const crankHub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.38, 20), frameMaterial);
    crankHub.position.copy(crank);
    crankHub.rotation.x = Math.PI / 2;
    bike.add(
      crankHub,
      createRod(frameMaterial, vec(crank.x, crank.y, -crankAxleZ), vec(crank.x, crank.y, crankAxleZ), 0.065)
    );

    // Coffee Cup Rider
    const cupPivot = new THREE.Group();
    cupPivot.position.set(-0.45, 2.06, 0);
    bike.add(cupPivot);
    const cup = new THREE.Group();
    cup.position.set(-0.3, 1.02, 0);
    cupPivot.add(cup);

    const cupProfile = [
      new THREE.Vector2(0, -1.1),
      new THREE.Vector2(0.72, -1.1),
      new THREE.Vector2(0.82, -1.08),
      new THREE.Vector2(0.92, -1.02),
      new THREE.Vector2(1.04, -0.78),
      new THREE.Vector2(1.18, -0.38),
      new THREE.Vector2(1.29, 0.07),
      new THREE.Vector2(1.36, 0.52),
      new THREE.Vector2(1.39, 0.92),
      new THREE.Vector2(1.36, 1.08),
      new THREE.Vector2(1.18, 0.98),
      new THREE.Vector2(1.18, 0.74),
      new THREE.Vector2(1.14, 0.38),
      new THREE.Vector2(1.06, -0.05),
      new THREE.Vector2(0.95, -0.42),
      new THREE.Vector2(0.84, -0.68),
      new THREE.Vector2(0.75, -0.74),
      new THREE.Vector2(0, -0.74),
    ];
    const cupOuterProfile = cupProfile.slice(0, 10);

    function getCupOuterRadius(y: number) {
      if (y <= cupOuterProfile[0].y) return cupOuterProfile[0].x;
      for (let i = 0; i < cupOuterProfile.length - 1; i++) {
        const a = cupOuterProfile[i];
        const b = cupOuterProfile[i + 1];
        if (y >= a.y && y <= b.y) {
          const t = (y - a.y) / (b.y - a.y);
          return THREE.MathUtils.lerp(a.x, b.x, t);
        }
      }
      return cupOuterProfile[cupOuterProfile.length - 1].x;
    }

    cup.add(new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 64), cupMaterial));
    const cupRim = new THREE.Mesh(new THREE.TorusGeometry(1.285, 0.09, 14, 64), cupMaterial);
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.y = 1.06;
    cup.add(cupRim);

    const handleCurve = new THREE.CatmullRomCurve3([
      vec(-1.3, 0.5, 0),
      vec(-1.72, 0.55, 0),
      vec(-2.08, 0.32, 0),
      vec(-2.18, 0.02, 0),
      vec(-2.06, -0.3, 0),
      vec(-1.7, -0.52, 0),
      vec(-1.08, -0.5, 0),
    ]);
    cup.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 40, 0.12, 12, false), cupMaterial));

    const eyeGeometry = new THREE.SphereGeometry(0.105, 20, 14);
    const nearEye = new THREE.Mesh(eyeGeometry, faceMaterial);
    nearEye.position.set(1.265, 0.37, 0.28);
    nearEye.scale.x = 0.38;
    const farEye = nearEye.clone();
    farEye.position.z = -0.28;
    cup.add(nearEye, farEye);

    const mouthAngles = [-0.09, -0.045, 0, 0.045, 0.09];
    const mouthY = [0, -0.04, -0.055, -0.04, 0];
    const mouthPoints = mouthAngles.map((angle, idx) => {
      const surfaceOffset = idx === 2 ? 0.002 : 0.008;
      const r = getCupOuterRadius(mouthY[idx]) + surfaceOffset;
      return vec(Math.cos(angle) * r, mouthY[idx], Math.sin(angle) * r);
    });
    cup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouthPoints), 24, 0.024, 8, false),
        faceMaterial
      )
    );

    const shoulderY = -0.2;
    const shoulderAngle = THREE.MathUtils.degToRad(68);
    const shoulderRadius = getCupOuterRadius(shoulderY) + 0.01;
    const shoulderX = Math.cos(shoulderAngle) * shoulderRadius;
    const shoulderZ = Math.sin(shoulderAngle) * shoulderRadius;
    const nearShoulderMarker = new THREE.Object3D();
    nearShoulderMarker.position.set(shoulderX, shoulderY, shoulderZ);
    const farShoulderMarker = new THREE.Object3D();
    farShoulderMarker.position.set(shoulderX, shoulderY, -shoulderZ);
    cup.add(nearShoulderMarker, farShoulderMarker);

    const nearPedalArm = createRod(frameMaterial, crank, crank, 0.045);
    const farPedalArm = createRod(frameMaterial, crank, crank, 0.045);
    const nearPedalAxle = createRod(frameMaterial, crank, crank, 0.04);
    const farPedalAxle = createRod(frameMaterial, crank, crank, 0.04);
    const nearPedal = createRod(pedalMaterial, crank, crank, 0.055);
    const farPedal = createRod(pedalMaterial, crank, crank, 0.055);
    bike.add(nearPedalArm, farPedalArm, nearPedalAxle, farPedalAxle, nearPedal, farPedal);

    const nearUpperLeg = createRod(limbMaterial, crank, crank, 0.075);
    const nearLowerLeg = createRod(limbMaterial, crank, crank, 0.075);
    const farUpperLeg = createRod(limbMaterial, crank, crank, 0.075);
    const farLowerLeg = createRod(limbMaterial, crank, crank, 0.075);
    const nearFoot = createRod(limbMaterial, crank, crank, 0.075);
    const farFoot = createRod(limbMaterial, crank, crank, 0.075);
    bike.add(nearUpperLeg, nearLowerLeg, farUpperLeg, farLowerLeg, nearFoot, farFoot);

    const nearUpperArm = createRod(limbMaterial, crank, crank, 0.075);
    const nearLowerArm = createRod(limbMaterial, crank, crank, 0.075);
    const farUpperArm = createRod(limbMaterial, crank, crank, 0.075);
    const farLowerArm = createRod(limbMaterial, crank, crank, 0.075);
    const handGeometry = new THREE.SphereGeometry(0.1, 16, 12);
    const nearHand = new THREE.Mesh(handGeometry, limbMaterial);
    const farHand = new THREE.Mesh(handGeometry, limbMaterial);
    bike.add(nearUpperArm, nearLowerArm, farUpperArm, farLowerArm, nearHand, farHand);

    const jointGeometry = new THREE.SphereGeometry(0.09, 16, 12);
    const nearKneeCap = new THREE.Mesh(jointGeometry, limbMaterial);
    const farKneeCap = new THREE.Mesh(jointGeometry, limbMaterial);
    const nearElbowCap = new THREE.Mesh(jointGeometry, limbMaterial);
    const farElbowCap = new THREE.Mesh(jointGeometry, limbMaterial);
    const nearAnkleCap = new THREE.Mesh(jointGeometry, limbMaterial);
    const farAnkleCap = new THREE.Mesh(jointGeometry, limbMaterial);
    bike.add(nearKneeCap, farKneeCap, nearElbowCap, farElbowCap, nearAnkleCap, farAnkleCap);

    bike.traverse((object) => {
      if ((object as THREE.Mesh).isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });

    const timer = new THREE.Timer();
    timer.connect(document);
    const bikeSpeed = 9.24;
    const gearRatio = 0.8913;
    const rollingRadius = wheelRadius + tireRadius;
    const wheelSpeed = bikeSpeed / rollingRadius;
    const pedalSpeed = wheelSpeed / gearRatio;
    const upperLegLength = 1.3;
    const lowerLegLength = 1.3;
    const upperArmLength = 1.08;
    const lowerArmLength = 1.08;
    const nearShoulder = new THREE.Vector3();
    const farShoulder = new THREE.Vector3();

    let lastW = width;
    let lastH = height;

    function syncSize(nextW: number, nextH: number) {
      if (nextW < 10 || nextH < 10) return;
      if (nextW === lastW && nextH === lastH) return;
      lastW = nextW;
      lastH = nextH;
      camera.aspect = nextW / nextH;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(cameraFraming / Math.min(camera.aspect, 1)));
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH, false);
    }

    function animate() {
      if (container) {
        syncSize(container.clientWidth, container.clientHeight);
      }
      timer.update();
      const elapsed = timer.getElapsed();
      const phase = elapsed * pedalSpeed;
      const s = Math.sin(phase);
      const c = Math.cos(phase);

      rearWheel.rotation.z = -elapsed * wheelSpeed;
      frontWheel.rotation.z = -elapsed * wheelSpeed;
      cupPivot.rotation.z = THREE.MathUtils.degToRad(c * 2);

      const blink = s > 0.95 ? 0.32 : 1;
      nearEye.scale.y = blink;
      farEye.scale.y = blink;

      const nearCrankEnd = vec(crank.x + c * 0.5, crank.y - s * 0.5, crankAxleZ);
      const farCrankEnd = vec(crank.x - c * 0.5, crank.y + s * 0.5, -crankAxleZ);
      setRod(nearPedalArm, vec(crank.x, crank.y, crankAxleZ), nearCrankEnd, 0.045);
      setRod(farPedalArm, vec(crank.x, crank.y, -crankAxleZ), farCrankEnd, 0.045);

      const nearPedalPoint = nearCrankEnd.clone();
      nearPedalPoint.z += pedalSpindleLength;
      const farPedalPoint = farCrankEnd.clone();
      farPedalPoint.z -= pedalSpindleLength;
      setRod(nearPedalAxle, nearCrankEnd, nearPedalPoint, 0.04);
      setRod(farPedalAxle, farCrankEnd, farPedalPoint, 0.04);

      const pedalBack = 0.14;
      const pedalFront = 0.3;
      setRod(nearPedal, nearPedalPoint.clone().add(vec(-pedalBack, 0, 0)), nearPedalPoint.clone().add(vec(pedalFront, 0, 0)), 0.055);
      setRod(farPedal, farPedalPoint.clone().add(vec(-pedalBack, 0, 0)), farPedalPoint.clone().add(vec(pedalFront, 0, 0)), 0.055);

      const nearHip = vec(cupPivot.position.x, cupPivot.position.y, nearPedalPoint.z);
      const nearAnkle = nearPedalPoint.clone().add(vec(-0.12, 0.13, 0));
      const nearKnee = getJoint(nearHip, nearAnkle, upperLegLength, lowerLegLength, 1);
      setRod(nearUpperLeg, nearHip, nearKnee, 0.075);
      setRod(nearLowerLeg, nearKnee, nearAnkle, 0.075);
      setRod(nearFoot, nearAnkle, nearAnkle.clone().add(vec(0.46, 0, 0)), 0.075);
      nearKneeCap.position.copy(nearKnee);
      nearAnkleCap.position.copy(nearAnkle);

      const farHip = vec(cupPivot.position.x, cupPivot.position.y, farPedalPoint.z);
      const farAnkle = farPedalPoint.clone().add(vec(-0.12, 0.13, 0));
      const farKnee = getJoint(farHip, farAnkle, upperLegLength, lowerLegLength, 1);
      setRod(farUpperLeg, farHip, farKnee, 0.075);
      setRod(farLowerLeg, farKnee, farAnkle, 0.075);
      setRod(farFoot, farAnkle, farAnkle.clone().add(vec(0.46, 0, 0)), 0.075);
      farKneeCap.position.copy(farKnee);
      farAnkleCap.position.copy(farAnkle);

      nearShoulderMarker.getWorldPosition(nearShoulder);
      farShoulderMarker.getWorldPosition(farShoulder);
      bike.worldToLocal(nearShoulder);
      bike.worldToLocal(farShoulder);

      const handYOffset = 0.14;
      const handZ = handlebarZ - 0.08;
      const nearHandPosition = vec(handlebarCentre.x, handlebarCentre.y + handYOffset, handZ);
      const farHandPosition = vec(handlebarCentre.x, handlebarCentre.y + handYOffset, -handZ);

      const nearElbow = getJoint(nearShoulder, nearHandPosition, upperArmLength, lowerArmLength, -1);
      setRod(nearUpperArm, nearShoulder, nearElbow, 0.075);
      setRod(nearLowerArm, nearElbow, nearHandPosition, 0.075);
      nearHand.position.copy(nearHandPosition);
      nearElbowCap.position.copy(nearElbow);

      const farElbow = getJoint(farShoulder, farHandPosition, upperArmLength, lowerArmLength, -1);
      setRod(farUpperArm, farShoulder, farElbow, 0.075);
      setRod(farLowerArm, farElbow, farHandPosition, 0.075);
      farHand.position.copy(farHandPosition);
      farElbowCap.position.copy(farElbow);

      const distance = elapsed * bikeSpeed;
      groundTexture.offset.x = (distance / (pathWidth / groundTexture.repeat.x)) % 1;

      for (let i = 0; i < parkSections.length; i++) {
        parkSections[i].position.x =
          (((i * sectionLength - distance) % parkLength) + parkLength) % parkLength - parkLength / 2;
      }

      controls.update();
      renderer.render(scene, camera);
    }

    renderer.setAnimationLoop(animate);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      syncSize(Math.round(entry.contentRect.width), Math.round(entry.contentRect.height));
    });
    resizeObserver.observe(container);

    return () => {
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      timer.dispose();
      controls.dispose();
      groundTexture.dispose();

      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geometries.add(mesh.geometry);
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => materials.add(m));
          else materials.add(mesh.material);
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  const handleSeasonChange = (next: Season) => {
    setSeason(next);
    applySeasonRef.current(next);
  };

  return (
    <div
      ref={containerRef}
      className={`hb-pr-stage relative w-full h-full overflow-hidden ${fullScreen ? 'hb-pr-fullscreen' : ''}`}
    >
      {webglError ? (
        <div className="h-full w-full flex items-center justify-center p-6 text-center text-sm font-bold text-[#222222]">
          WebGL 3D preview is unavailable in this browser context.
        </div>
      ) : (
        <canvas ref={canvasRef} className="hb-pr-canvas block w-full h-full" />
      )}

      <div className="hb-pr-hud">
        <div className="hb-pr-eyebrow">THREE.js</div>
        <h2 className="hb-pr-title">A ride through the park</h2>
        <div className="hb-pr-instructions">Drag to look around · scroll to zoom</div>
      </div>

      <div className="hb-pr-seasons" role="group" aria-label="Park season">
        <button
          type="button"
          data-season="spring"
          aria-pressed={season === 'spring'}
          onClick={() => handleSeasonChange('spring')}
        >
          Spring
        </button>
        <button
          type="button"
          data-season="fall"
          aria-pressed={season === 'fall'}
          onClick={() => handleSeasonChange('fall')}
        >
          Fall
        </button>
        {backHref && (
          <Link
            href={backHref}
            className="px-3 py-1.5 rounded-full bg-[#222222] text-[#F1B84A] text-[11px] font-bold flex items-center"
          >
            Back
          </Link>
        )}
      </div>
    </div>
  );
}
