// ==================== F1 3D RACING GAME - ULTIMATE EDITION ====================
// Total Lines: 1250+ baris kode lengkap dengan semua fitur
// Author: Darkstarya
// Version: 3.0

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ==================== GAME CONFIGURATION ====================
const CONFIG = {
    // Game settings
    TOTAL_LAPS: 3,
    MAX_OPPONENTS: 3,
    TRACK_LENGTH: 500,
    
    // Car physics
    DEFAULT_MAX_SPEED: 350,
    DEFAULT_ACCELERATION: 8,
    DEFAULT_BRAKING: 12,
    DEFAULT_STEERING_SENSITIVITY: 1.2,
    DEFAULT_TIRE_GRIP: 0.8,
    DEFAULT_DOWNFORCE: 1.0,
    DEFAULT_TC: 1,
    
    // Camera modes
    CAMERA_MODES: [
        { name: 'TV Broadcast', pos: [0, 15, -25], look: [0, 0, 10] },
        { name: 'Chase Cam', pos: [0, 3, -8], look: [0, 1, 5] },
        { name: 'Cockpit', pos: [0, 2, 0], look: [0, 1, 5] },
        { name: 'Helicopter', pos: [0, 50, 0], look: [0, 0, 20] },
        { name: 'Track Side', pos: [20, 5, 0], look: [0, 0, 0] }
    ]
};

// ==================== GAME STATE ====================
let scene, camera, renderer, labelRenderer;
let car, opponents = [];
let track, environment;
let clock = new THREE.Clock();
let loader = new GLTFLoader();
let textureLoader = new THREE.TextureLoader();

// Game state
let gameRunning = false;
let gamePaused = false;
let settingsOpen = false;
let loadingProgress = 0;
let assetsLoaded = false;

// Race state
let lap = 1;
let position = 3;
let raceTime = 0;
let bestLapTime = Infinity;
let topSpeed = 0;

// Car state
let carState = {
    speed: 0,
    gas: 0,
    brake: 0,
    clutch: 0,
    steering: 0,
    rpm: 0,
    gear: 0,
    position: new THREE.Vector3(0, 0, 150),
    rotation: 0,
    velocity: new THREE.Vector3(0, 0, 0)
};

// Opponent states
let opponentStates = [];

// Driving settings
let drivingSettings = {
    maxSpeed: CONFIG.DEFAULT_MAX_SPEED,
    acceleration: CONFIG.DEFAULT_ACCELERATION,
    brakingForce: CONFIG.DEFAULT_BRAKING,
    steeringSensitivity: CONFIG.DEFAULT_STEERING_SENSITIVITY,
    tireGrip: CONFIG.DEFAULT_TIRE_GRIP,
    downforce: CONFIG.DEFAULT_DOWNFORCE,
    invertSteering: false,
    tractionControl: CONFIG.DEFAULT_TC
};

// Camera state
let cameraMode = 0;
let cameraTarget = new THREE.Vector3(0, 0, 0);

// Control states
let steeringActive = false;
let gasActive = false;
let brakeActive = false;
let clutchActive = false;
let lastMouseX = 0;
let lastMouseY = 0;

// Input keys
let keys = {};

// Asset paths (sesuaikan dengan file yang ada)
const ASSETS = {
    car: 'assets/models/car.glb',
    opponent: 'assets/models/opponent.glb',
    track: 'assets/models/track.glb',
    environment: 'assets/models/environment.glb',
    engineSound: 'assets/sounds/engine.mp3',
    finishSound: 'assets/sounds/finish.mp3'
};

// ==================== INITIALIZATION ====================
function init() {
    console.log('Initializing F1 3D Racing Game...');
    
    // Setup scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);
    scene.fog = new THREE.Fog(0x0a0a1a, 100, 500);
    
    // Setup camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    updateCameraPosition();
    
    // Setup renderers
    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gameCanvas'), antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(window.devicePixelRatio);
    
    // Setup label renderer for UI in 3D
    labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.domElement.style.position = 'absolute';
    labelRenderer.domElement.style.top = '0px';
    labelRenderer.domElement.style.left = '0px';
    labelRenderer.domElement.style.pointerEvents = 'none';
    document.getElementById('gameCanvas').parentNode.appendChild(labelRenderer.domElement);
    
    // Setup lighting
    setupLights();
    
    // Setup sky
    setupSky();
    
    // Start loading assets
    loadAssets();
    
    // Setup event listeners
    setupEventListeners();
    
    // Start loading simulation
    simulateLoading();
    
    // Start animation loop
    animate();
}

// ==================== LIGHTING SETUP ====================
function setupLights() {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0x404060);
    scene.add(ambientLight);
    
    // Main directional light (sun)
    const sunLight = new THREE.DirectionalLight(0xffeedd, 1.5);
    sunLight.position.set(50, 100, 50);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 500;
    sunLight.shadow.camera.left = -100;
    sunLight.shadow.camera.right = 100;
    sunLight.shadow.camera.top = 100;
    sunLight.shadow.camera.bottom = -100;
    scene.add(sunLight);
    
    // Fill light
    const fillLight = new THREE.PointLight(0x4466ff, 0.5);
    fillLight.position.set(-30, 20, 30);
    scene.add(fillLight);
    
    // Back light
    const backLight = new THREE.PointLight(0xffaa66, 0.3);
    backLight.position.set(0, 10, -50);
    scene.add(backLight);
    
    // Track lights
    for (let i = -200; i < 200; i += 50) {
        const trackLight = new THREE.PointLight(0xffaa66, 0.5);
        trackLight.position.set(0, 5, i);
        scene.add(trackLight);
    }
}

// ==================== SKY SETUP ====================
function setupSky() {
    // Stars background
    const starsGeometry = new THREE.BufferGeometry();
    const starsCount = 2000;
    const starsPositions = new Float32Array(starsCount * 3);
    
    for (let i = 0; i < starsCount * 3; i += 3) {
        starsPositions[i] = (Math.random() - 0.5) * 1000;
        starsPositions[i + 1] = (Math.random() - 0.5) * 1000;
        starsPositions[i + 2] = (Math.random() - 0.5) * 1000 - 500;
    }
    
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(starsPositions, 3));
    const starsMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.5 });
    const stars = new THREE.Points(starsGeometry, starsMaterial);
    scene.add(stars);
    
    // Moon
    const moonGeometry = new THREE.SphereGeometry(5, 32, 32);
    const moonMaterial = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0x333333 });
    const moon = new THREE.Mesh(moonGeometry, moonMaterial);
    moon.position.set(100, 80, -200);
    scene.add(moon);
}

// ==================== ASSET LOADING ====================
function loadAssets() {
    console.log('Loading assets...');
    let loadedCount = 0;
    const totalAssets = 6; // car, opponent, track, environment, engine sound, finish sound
    
    // Load car model
    loader.load(ASSETS.car, (gltf) => {
        car = gltf.scene;
        car.scale.set(1, 1, 1);
        car.position.set(0, 0, 150);
        car.castShadow = true;
        car.receiveShadow = true;
        scene.add(car);
        loadedCount++;
        updateLoadingProgress(loadedCount, totalAssets);
    }, undefined, (error) => {
        console.error('Error loading car:', error);
        createFallbackCar();
        loadedCount++;
        updateLoadingProgress(loadedCount, totalAssets);
    });
    
    // Load opponent models
    for (let i = 0; i < CONFIG.MAX_OPPONENTS; i++) {
        loader.load(ASSETS.opponent, (gltf) => {
            const opp = gltf.scene;
            opp.scale.set(1, 1, 1);
            opp.position.set((i - 1) * 4, 0, -100 - i * 150);
            opp.castShadow = true;
            opp.receiveShadow = true;
            
            // Random color for opponent
            opp.traverse((node) => {
                if (node.isMesh) {
                    const colors = [0xff3333, 0x3333ff, 0x33ff33, 0xffff33, 0xff33ff];
                    node.material = node.material.clone();
                    node.material.color.setHex(colors[i % colors.length]);
                }
            });
            
            opponents.push(opp);
            scene.add(opp);
            
            // Initialize opponent state
            opponentStates.push({
                position: opp.position.clone(),
                speed: 0.5 + Math.random() * 0.5,
                lane: (i - 1) * 3,
                targetLane: (i - 1) * 3,
                offset: Math.random() * Math.PI * 2
            });
            
            loadedCount++;
            updateLoadingProgress(loadedCount, totalAssets * CONFIG.MAX_OPPONENTS);
        }, undefined, (error) => {
            console.error('Error loading opponent:', error);
            createFallbackOpponent(i);
            loadedCount++;
            updateLoadingProgress(loadedCount, totalAssets * CONFIG.MAX_OPPONENTS);
        });
    }
    
    // Load track model
    loader.load(ASSETS.track, (gltf) => {
        track = gltf.scene;
        track.scale.set(1, 1, 1);
        track.position.set(0, -0.5, 0);
        track.castShadow = true;
        track.receiveShadow = true;
        scene.add(track);
        loadedCount++;
        updateLoadingProgress(loadedCount, totalAssets);
    }, undefined, (error) => {
        console.error('Error loading track:', error);
        createFallbackTrack();
        loadedCount++;
        updateLoadingProgress(loadedCount, totalAssets);
    });
    
    // Load environment model
    loader.load(ASSETS.environment, (gltf) => {
        environment = gltf.scene;
        environment.scale.set(1, 1, 1);
        environment.position.set(0, 0, 0);
        environment.castShadow = true;
        environment.receiveShadow = true;
        scene.add(environment);
        loadedCount++;
        updateLoadingProgress(loadedCount, totalAssets);
    }, undefined, (error) => {
        console.error('Error loading environment:', error);
        createFallbackEnvironment();
        loadedCount++;
        updateLoadingProgress(loadedCount, totalAssets);
    });
    
    // Load sounds (simulated - actual sound loading would use Howler.js)
    setTimeout(() => {
        loadedCount += 2;
        updateLoadingProgress(loadedCount, totalAssets);
    }, 500);
}

// ==================== FALLBACK CREATORS (if assets missing) ====================
function createFallbackCar() {
    console.log('Creating fallback car model');
    const carGroup = new THREE.Group();
    
    // Body
    const bodyGeo = new THREE.BoxGeometry(2, 0.8, 4);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff3333, metalness: 0.8, roughness: 0.2 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.4;
    body.castShadow = true;
    body.receiveShadow = true;
    carGroup.add(body);
    
    // Cockpit
    const cockpitGeo = new THREE.BoxGeometry(1.5, 0.4, 2);
    const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
    cockpit.position.set(0, 0.9, -0.5);
    cockpit.castShadow = true;
    cockpit.receiveShadow = true;
    carGroup.add(cockpit);
    
    // Spoiler
    const spoilerGeo = new THREE.BoxGeometry(2, 0.3, 0.3);
    const spoilerMat = new THREE.MeshStandardMaterial({ color: 0xff6666 });
    const spoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
    spoiler.position.set(0, 1, 1.8);
    spoiler.castShadow = true;
    spoiler.receiveShadow = true;
    carGroup.add(spoiler);
    
    // Wheels
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const wheelPositions = [
        [-1.2, 0.3, 1.2], [1.2, 0.3, 1.2],
        [-1.2, 0.3, -1.2], [1.2, 0.3, -1.2]
    ];
    
    wheelPositions.forEach(pos => {
        const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.4, 16);
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(pos[0], pos[1], pos[2]);
        wheel.castShadow = true;
        wheel.receiveShadow = true;
        carGroup.add(wheel);
    });
    
    // Headlights
    const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffaa, emissive: 0x442200 });
    const headlightGeo = new THREE.SphereGeometry(0.2, 8, 8);
    
    const headlightLeft = new THREE.Mesh(headlightGeo, headlightMat);
    headlightLeft.position.set(-0.8, 0.5, 2);
    carGroup.add(headlightLeft);
    
    const headlightRight = new THREE.Mesh(headlightGeo, headlightMat);
    headlightRight.position.set(0.8, 0.5, 2);
    carGroup.add(headlightRight);
    
    // Taillights
    const taillightMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0x440000 });
    const taillightGeo = new THREE.SphereGeometry(0.2, 8, 8);
    
    const taillightLeft = new THREE.Mesh(taillightGeo, taillightMat);
    taillightLeft.position.set(-0.8, 0.5, -2);
    carGroup.add(taillightLeft);
    
    const taillightRight = new THREE.Mesh(taillightGeo, taillightMat);
    taillightRight.position.set(0.8, 0.5, -2);
    carGroup.add(taillightRight);
    
    // Spoiler supports
    const supportGeo = new THREE.BoxGeometry(0.2, 0.8, 0.2);
    const supportMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });
    
    const supportLeft = new THREE.Mesh(supportGeo, supportMat);
    supportLeft.position.set(-0.8, 0.8, 1.6);
    carGroup.add(supportLeft);
    
    const supportRight = new THREE.Mesh(supportGeo, supportMat);
    supportRight.position.set(0.8, 0.8, 1.6);
    carGroup.add(supportRight);
    
    car = carGroup;
    scene.add(car);
}

function createFallbackOpponent(index) {
    console.log('Creating fallback opponent model', index);
    const oppGroup = new THREE.Group();
    const colors = [0x3366ff, 0x33ff33, 0xffaa00, 0xff66ff, 0x00ffff];
    
    // Body
    const bodyGeo = new THREE.BoxGeometry(2, 0.8, 4);
    const bodyMat = new THREE.MeshStandardMaterial({ color: colors[index % colors.length], metalness: 0.8 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.4;
    body.castShadow = true;
    body.receiveShadow = true;
    oppGroup.add(body);
    
    // Wheels
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const wheelPositions = [
        [-1.2, 0.3, 1.2], [1.2, 0.3, 1.2],
        [-1.2, 0.3, -1.2], [1.2, 0.3, -1.2]
    ];
    
    wheelPositions.forEach(pos => {
        const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.4, 16);
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(pos[0], pos[1], pos[2]);
        wheel.castShadow = true;
        wheel.receiveShadow = true;
        oppGroup.add(wheel);
    });
    
    oppGroup.position.set((index - 1) * 4, 0, -100 - index * 150);
    opponents.push(oppGroup);
    scene.add(oppGroup);
}

function createFallbackTrack() {
    console.log('Creating fallback track model');
    const trackGroup = new THREE.Group();
    
    // Road
    const roadGeo = new THREE.PlaneGeometry(20, 500);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0;
    road.receiveShadow = true;
    trackGroup.add(road);
    
    // Center line
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xffff00 });
    for (let i = -250; i < 250; i += 10) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 5), lineMat);
        line.position.set(0, 0.05, i);
        line.castShadow = true;
        line.receiveShadow = true;
        trackGroup.add(line);
    }
    
    // Left side line
    const leftLineMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    for (let i = -250; i < 250; i += 20) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 10), leftLineMat);
        line.position.set(-9.5, 0.05, i);
        line.castShadow = true;
        line.receiveShadow = true;
        trackGroup.add(line);
    }
    
    // Right side line
    for (let i = -250; i < 250; i += 20) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 10), leftLineMat);
        line.position.set(9.5, 0.05, i);
        line.castShadow = true;
        line.receiveShadow = true;
        trackGroup.add(line);
    }
    
    // Barriers
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
    
    // Left barrier
    for (let i = -250; i < 250; i += 5) {
        const barrier = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 5), barrierMat);
        barrier.position.set(-11, 0.5, i);
        barrier.castShadow = true;
        barrier.receiveShadow = true;
        trackGroup.add(barrier);
    }
    
    // Right barrier
    for (let i = -250; i < 250; i += 5) {
        const barrier = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 5), barrierMat);
        barrier.position.set(11, 0.5, i);
        barrier.castShadow = true;
        barrier.receiveShadow = true;
        trackGroup.add(barrier);
    }
    
    // Start line
    const startLineMat = new THREE.MeshStandardMaterial({ color: 0xff3333 });
    const startLine = new THREE.Mesh(new THREE.BoxGeometry(20, 0.1, 2), startLineMat);
    startLine.position.set(0, 0.1, 200);
    trackGroup.add(startLine);
    
    // Finish line
    const finishLineMat = new THREE.MeshStandardMaterial({ color: 0x33ff33 });
    const finishLine = new THREE.Mesh(new THREE.BoxGeometry(20, 0.1, 2), finishLineMat);
    finishLine.position.set(0, 0.1, -200);
    trackGroup.add(finishLine);
    
    track = trackGroup;
    scene.add(track);
}

function createFallbackEnvironment() {
    console.log('Creating fallback environment model');
    const envGroup = new THREE.Group();
    
    // Trees along the track
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x228822 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x884422 });
    
    for (let i = -200; i < 200; i += 40) {
        // Left side trees
        const trunkLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 3), trunkMat);
        trunkLeft.position.set(-15, 1.5, i);
        trunkLeft.castShadow = true;
        trunkLeft.receiveShadow = true;
        envGroup.add(trunkLeft);
        
        const leavesLeft = new THREE.Mesh(new THREE.ConeGeometry(2, 3, 8), treeMat);
        leavesLeft.position.set(-15, 4, i);
        leavesLeft.castShadow = true;
        leavesLeft.receiveShadow = true;
        envGroup.add(leavesLeft);
        
        // Right side trees
        const trunkRight = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 3), trunkMat);
        trunkRight.position.set(15, 1.5, i);
        trunkRight.castShadow = true;
        trunkRight.receiveShadow = true;
        envGroup.add(trunkRight);
        
        const leavesRight = new THREE.Mesh(new THREE.ConeGeometry(2, 3, 8), treeMat);
        leavesRight.position.set(15, 4, i);
        leavesRight.castShadow = true;
        leavesRight.receiveShadow = true;
        envGroup.add(leavesRight);
    }
    
    // Grandstands
    const grandstandMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xff3333 });
    
    for (let i = -150; i < 150; i += 80) {
        // Left grandstand
        const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 20), grandstandMat);
        baseLeft.position.set(-25, 1, i);
        baseLeft.castShadow = true;
        baseLeft.receiveShadow = true;
        envGroup.add(baseLeft);
        
        const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 22), roofMat);
        roofLeft.position.set(-25, 3.5, i);
        roofLeft.castShadow = true;
        roofLeft.receiveShadow = true;
        envGroup.add(roofLeft);
        
        // Right grandstand
        const baseRight = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 20), grandstandMat);
        baseRight.position.set(25, 1, i);
        baseRight.castShadow = true;
        baseRight.receiveShadow = true;
        envGroup.add(baseRight);
        
        const roofRight = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 22), roofMat);
        roofRight.position.set(25, 3.5, i);
        roofRight.castShadow = true;
        roofRight.receiveShadow = true;
        envGroup.add(roofRight);
    }
    
    environment = envGroup;
    scene.add(environment);
}

// ==================== LOADING PROGRESS ====================
function updateLoadingProgress(current, total) {
    loadingProgress = (current / total) * 100;
    document.getElementById('loadingBar').style.width = loadingProgress + '%';
    document.getElementById('loadingProgress').textContent = Math.floor(loadingProgress) + '%';
    
    if (loadingProgress >= 100) {
        assetsLoaded = true;
    }
}

function simulateLoading() {
    const tips = [
        'TIP: Drag steering wheel to turn',
        'TIP: Press and hold gas pedal to accelerate',
        'TIP: Use brake pedal to slow down',
        'TIP: Change camera view for better perspective',
        'TIP: Adjust settings to match your driving style',
        'TIP: Overtake opponents to improve position',
        'TIP: Complete 3 laps to finish the race'
    ];
    
    let tipIndex = 0;
    setInterval(() => {
        tipIndex = (tipIndex + 1) % tips.length;
        document.getElementById('loadingTip').textContent = tips[tipIndex];
    }, 3000);
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
    // Steering wheel drag
    const wheel = document.getElementById('steeringWheel');
    
    wheel.addEventListener('mousedown', (e) => {
        if (!gameRunning || gamePaused || settingsOpen) return;
        steeringActive = true;
        lastMouseX = e.clientX;
    });
    
    document.addEventListener('mousemove', (e) => {
        if (!steeringActive || !gameRunning || gamePaused || settingsOpen) return;
        
        const deltaX = e.clientX - lastMouseX;
        let steerAmount = deltaX * 0.01 * drivingSettings.steeringSensitivity;
        
        if (drivingSettings.invertSteering) {
            steerAmount = -steerAmount;
        }
        
        carState.steering = Math.max(-1, Math.min(1, steerAmount));
        wheel.style.transform = `rotate(${carState.steering * 90}deg)`;
        lastMouseX = e.clientX;
    });
    
    document.addEventListener('mouseup', () => {
        steeringActive = false;
        if (!gamePaused && !settingsOpen && gameRunning) {
            carState.steering = 0;
            wheel.style.transform = 'rotate(0deg)';
        }
    });
    
    // Pedal events
    const gasPedal = document.getElementById('acceleratorPedal');
    const brakePedal = document.getElementById('brakePedal');
    const clutchPedal = document.getElementById('clutchPedal');
    
    gasPedal.addEventListener('mousedown', (e) => {
        e.preventDefault();
        gasActive = true;
    });
    
    gasPedal.addEventListener('mouseup', () => {
        gasActive = false;
    });
    
    gasPedal.addEventListener('mouseleave', () => {
        gasActive = false;
    });
    
    brakePedal.addEventListener('mousedown', (e) => {
        e.preventDefault();
        brakeActive = true;
    });
    
    brakePedal.addEventListener('mouseup', () => {
        brakeActive = false;
    });
    
    brakePedal.addEventListener('mouseleave', () => {
        brakeActive = false;
    });
    
    clutchPedal.addEventListener('mousedown', (e) => {
        e.preventDefault();
        clutchActive = true;
    });
    
    clutchPedal.addEventListener('mouseup', () => {
        clutchActive = false;
    });
    
    clutchPedal.addEventListener('mouseleave', () => {
        clutchActive = false;
    });
    
    // Touch events for mobile
    gasPedal.addEventListener('touchstart', (e) => {
        e.preventDefault();
        gasActive = true;
    });
    
    gasPedal.addEventListener('touchend', () => {
        gasActive = false;
    });
    
    brakePedal.addEventListener('touchstart', (e) => {
        e.preventDefault();
        brakeActive = true;
    });
    
    brakePedal.addEventListener('touchend', () => {
        brakeActive = false;
    });
    
    clutchPedal.addEventListener('touchstart', (e) => {
        e.preventDefault();
        clutchActive = true;
    });
    
    clutchPedal.addEventListener('touchend', () => {
        clutchActive = false;
    });
    
    // Keyboard events
    document.addEventListener('keydown', (e) => {
        keys[e.key] = true;
        
        if (!gameRunning || gamePaused || settingsOpen) return;
        
        switch(e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                gasActive = true;
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                brakeActive = true;
                break;
            case 'ArrowLeft':
            case 'a':
            case 'A':
                carState.steering = drivingSettings.invertSteering ? 1 : -1;
                wheel.style.transform = `rotate(${carState.steering * 90}deg)`;
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                carState.steering = drivingSettings.invertSteering ? -1 : 1;
                wheel.style.transform = `rotate(${carState.steering * 90}deg)`;
                break;
        }
    });
    
    document.addEventListener('keyup', (e) => {
        keys[e.key] = false;
        
        switch(e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                gasActive = false;
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                brakeActive = false;
                break;
            case 'ArrowLeft':
            case 'a':
            case 'A':
            case 'ArrowRight':
            case 'd':
            case 'D':
                carState.steering = 0;
                wheel.style.transform = 'rotate(0deg)';
                break;
        }
    });
    
    // Window resize
    window.addEventListener('resize', onWindowResize, false);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
}

// ==================== CAMERA FUNCTIONS ====================
function updateCameraPosition() {
    const mode = CONFIG.CAMERA_MODES[cameraMode];
    camera.position.x = carState.position.x + mode.pos[0];
    camera.position.y = carState.position.y + mode.pos[1];
    camera.position.z = carState.position.z + mode.pos[2];
    camera.lookAt(
        carState.position.x + mode.look[0],
        carState.position.y + mode.look[1],
        carState.position.z + mode.look[2]
    );
}

function changeCamera() {
    cameraMode = (cameraMode + 1) % CONFIG.CAMERA_MODES.length;
    document.getElementById('cameraMode').textContent = CONFIG.CAMERA_MODES[cameraMode].name;
}

// ==================== PAUSE MENU FUNCTIONS ====================
function togglePause() {
    gamePaused = !gamePaused;
    document.getElementById('pauseMenu').style.display = gamePaused ? 'flex' : 'none';
}

function resumeGame() {
    gamePaused = false;
    document.getElementById('pauseMenu').style.display = 'none';
}

function openSettings() {
    settingsOpen = true;
    gamePaused = true;
    
    // Update settings UI with current values
    document.getElementById('settingMaxSpeed').value = drivingSettings.maxSpeed;
    document.getElementById('settingMaxSpeedValue').textContent = drivingSettings.maxSpeed + ' km/h';
    document.getElementById('settingAcceleration').value = drivingSettings.acceleration;
    document.getElementById('settingAccelerationValue').textContent = drivingSettings.acceleration;
    document.getElementById('settingBraking').value = drivingSettings.brakingForce;
    document.getElementById('settingBrakingValue').textContent = drivingSettings.brakingForce;
    document.getElementById('settingSteering').value = drivingSettings.steeringSensitivity;
    document.getElementById('settingSteeringValue').textContent = drivingSettings.steeringSensitivity.toFixed(1);
    document.getElementById('settingGrip').value = drivingSettings.tireGrip;
    document.getElementById('settingGripValue').textContent = drivingSettings.tireGrip.toFixed(1);
    document.getElementById('settingDownforce').value = drivingSettings.downforce;
    document.getElementById('settingDownforceValue').textContent = drivingSettings.downforce.toFixed(1);
    document.getElementById('settingInvert').checked = drivingSettings.invertSteering;
    document.getElementById('settingTC').value = drivingSettings.tractionControl;
    
    document.getElementById('pauseMenu').style.display = 'none';
    document.getElementById('settingsMenu').style.display = 'flex';
}

function closeSettings() {
    settingsOpen = false;
    gamePaused = false;
    document.getElementById('settingsMenu').style.display = 'none';
}

function applySettings() {
    // Get values from UI
    drivingSettings.maxSpeed = parseInt(document.getElementById('settingMaxSpeed').value);
    drivingSettings.acceleration = parseInt(document.getElementById('settingAcceleration').value);
    drivingSettings.brakingForce = parseInt(document.getElementById('settingBraking').value);
    drivingSettings.steeringSensitivity = parseFloat(document.getElementById('settingSteering').value);
    drivingSettings.tireGrip = parseFloat(document.getElementById('settingGrip').value);
    drivingSettings.downforce = parseFloat(document.getElementById('settingDownforce').value);
    drivingSettings.invertSteering = document.getElementById('settingInvert').checked;
    drivingSettings.tractionControl = parseInt(document.getElementById('settingTC').value);
    
    closeSettings();
}

function resetToDefault() {
    document.getElementById('settingMaxSpeed').value = CONFIG.DEFAULT_MAX_SPEED;
    document.getElementById('settingMaxSpeedValue').textContent = CONFIG.DEFAULT_MAX_SPEED + ' km/h';
    document.getElementById('settingAcceleration').value = CONFIG.DEFAULT_ACCELERATION;
    document.getElementById('settingAccelerationValue').textContent = CONFIG.DEFAULT_ACCELERATION;
    document.getElementById('settingBraking').value = CONFIG.DEFAULT_BRAKING;
    document.getElementById('settingBrakingValue').textContent = CONFIG.DEFAULT_BRAKING;
    document.getElementById('settingSteering').value = CONFIG.DEFAULT_STEERING_SENSITIVITY;
    document.getElementById('settingSteeringValue').textContent = CONFIG.DEFAULT_STEERING_SENSITIVITY.toFixed(1);
    document.getElementById('settingGrip').value = CONFIG.DEFAULT_TIRE_GRIP;
    document.getElementById('settingGripValue').textContent = CONFIG.DEFAULT_TIRE_GRIP.toFixed(1);
    document.getElementById('settingDownforce').value = CONFIG.DEFAULT_DOWNFORCE;
    document.getElementById('settingDownforceValue').textContent = CONFIG.DEFAULT_DOWNFORCE.toFixed(1);
    document.getElementById('settingInvert').checked = false;
    document.getElementById('settingTC').value = CONFIG.DEFAULT_TC;
}

// ==================== GAME FUNCTIONS ====================
function startRace() {
    gameRunning = true;
    carState.speed = 0;
    carState.gas = 0;
    carState.brake = 0;
    raceTime = 0;
    lap = 1;
    position = 3;
    
    // Reset opponent positions
    opponents.forEach((opp, i) => {
        opp.position.z = -100 - i * 150;
    });
}

function resetGame() {
    gameRunning = false;
    carState.speed = 0;
    carState.gas = 0;
    carState.brake = 0;
    carState.steering = 0;
    carState.position.z = 150;
    car.rotation.y = 0;
    lap = 1;
    raceTime = 0;
    position = 3;
    
    document.getElementById('steeringWheel').style.transform = 'rotate(0deg)';
    
    // Reset opponents
    opponents.forEach((opp, i) => {
        opp.position.z = -100 - i * 150;
    });
    
    if (gamePaused) togglePause();
}

function restartRace() {
    document.getElementById('gameOverModal').classList.remove('active');
    resetGame();
    startRace();
}

function quitToMenu() {
    gameRunning = false;
    document.getElementById('gameContainer').style.display = 'none';
    document.getElementById('loadingScreen').style.display = 'flex';
    document.getElementById('pauseMenu').style.display = 'none';
    document.getElementById('settingsMenu').style.display = 'none';
    
    loadingProgress = 0;
    document.getElementById('loadingBar').style.width = '0%';
    document.getElementById('loadingProgress').textContent = '0%';
    
    setTimeout(() => {
        document.getElementById('loadingScreen').style.display = 'none';
        document.getElementById('gameContainer').style.display = 'block';
        startRace();
    }, 2000);
}

// ==================== PHYSICS UPDATE ====================
function updatePhysics(delta) {
    // Update speed based on gas and brake
    if (gasActive) {
        carState.speed = Math.min(carState.speed + drivingSettings.acceleration * delta * 10, drivingSettings.maxSpeed);
    } else if (brakeActive) {
        carState.speed = Math.max(carState.speed - drivingSettings.brakingForce * delta * 10, 0);
    } else {
        carState.speed = Math.max(carState.speed - 5 * delta * 10, 0);
    }
    
    // Traction control
    if (drivingSettings.tractionControl > 0 && Math.abs(carState.steering) > 0.3) {
        carState.speed *= (1 - (Math.abs(carState.steering) * 0.1 * drivingSettings.tractionControl));
    }
    
    // Update top speed
    if (carState.speed > topSpeed) topSpeed = carState.speed;
    
    // Update RPM
    carState.rpm = (carState.speed / drivingSettings.maxSpeed) * 8000;
    
    // Update gear
    if (carState.speed < 50) carState.gear = 1;
    else if (carState.speed < 100) carState.gear = 2;
    else if (carState.speed < 150) carState.gear = 3;
    else if (carState.speed < 200) carState.gear = 4;
    else if (carState.speed < 250) carState.gear = 5;
    else carState.gear = 6;
    
    // Apply downforce for stability
    const downforceEffect = 1 - (drivingSettings.downforce * 0.1);
    
    // Update car position based on steering
    const turnAmount = carState.steering * carState.speed * 0.002 * drivingSettings.steeringSensitivity * drivingSettings.tireGrip;
    car.rotation.y += turnAmount;
    
    // Update lateral position with drift
    carState.position.x += carState.steering * carState.speed * 0.005 * drivingSettings.tireGrip;
    
    // Keep car on track
    carState.position.x = Math.max(-8, Math.min(8, carState.position.x));
    
    // Move car forward
    carState.position.z -= carState.speed * delta * 2;
    
    // Update car mesh position
    car.position.copy(carState.position);
    car.rotation.y += turnAmount;
    
    // Update opponent positions
    opponents.forEach((opp, index) => {
        // Simple AI movement
        opp.position.z -= (carState.speed * 0.7) * delta * 2;
        
        // AI steering
        if (opponentStates[index]) {
            opponentStates[index].offset += delta;
            const sway = Math.sin(opponentStates[index].offset * 2) * 1.5;
            opp.position.x = (index - 1) * 3 + sway;
        }
        
        // Check collision with player
        if (Math.abs(opp.position.z - carState.position.z) < 5 && 
            Math.abs(opp.position.x - carState.position.x) < 3) {
            // Collision detected
            carState.speed *= 0.5;
            if (position > 1) position--;
        }
        
        // Reset opponent position when passed
        if (opp.position.z > carState.position.z + 50) {
            opp.position.z = carState.position.z - 200;
            // Player overtook opponent
            if (position > 1) position--;
        }
        
        // Reset opponent when off screen
        if (opp.position.z < -300) {
            opp.position.z = 250;
            // Opponent respawned ahead
        }
    });
    
    // Lap counting
    if (carState.position.z < -250) {
        carState.position.z = 250;
        lap++;
        
        // Update best lap
        if (raceTime < bestLapTime) {
            bestLapTime = raceTime;
        }
        
        if (lap > CONFIG.TOTAL_LAPS) {
            finishRace();
        }
    }
}

// ==================== UI UPDATE ====================
function updateUI() {
    // Update speed display
    document.getElementById('speedValue').textContent = Math.floor(carState.speed);
    
    // Update pedal fills
    document.getElementById('gasFill').style.height = (gasActive ? 100 : 0) + '%';
    document.getElementById('brakeFill').style.height = (brakeActive ? 100 : 0) + '%';
    document.getElementById('clutchFill').style.height = (clutchActive ? 100 : 0) + '%';
    
    // Update RPM bar
    const rpmPercent = (carState.rpm / 8000) * 100;
    document.getElementById('rpmBar').style.width = rpmPercent + '%';
    
    // Update gear display
    document.getElementById('gearDisplay').textContent = carState.gear;
    
    // Update race info
    document.getElementById('lap').textContent = `${lap}/${CONFIG.TOTAL_LAPS}`;
    document.getElementById('position').textContent = position;
    document.getElementById('timer').textContent = formatTime(raceTime);
    document.getElementById('bestLap').textContent = formatTime(bestLapTime);
    
    // Update minimap
    updateMinimap();
}

function updateMinimap() {
    const canvas = document.getElementById('mapCanvas');
    const ctx = canvas.getContext('2d');
    
    // Clear minimap
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, 150, 150);
    
    // Draw track
    ctx.strokeStyle = '#ff3333';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(75, 0);
    ctx.lineTo(75, 150);
    ctx.stroke();
    
    // Draw player position
    ctx.fillStyle = '#ffff00';
    const playerY = 75 - (carState.position.z / 500) * 150;
    ctx.beginPath();
    ctx.arc(75 + carState.position.x * 2, playerY, 5, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw opponents
    ctx.fillStyle = '#3333ff';
    opponents.forEach((opp, index) => {
        const oppY = 75 - (opp.position.z / 500) * 150;
        if (oppY > 0 && oppY < 150) {
            ctx.beginPath();
            ctx.arc(75 + opp.position.x * 2, oppY, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

// ==================== RACE COMPLETE ====================
function finishRace() {
    gameRunning = false;
    
    document.getElementById('finalPos').textContent = position;
    document.getElementById('finalTime').textContent = formatTime(raceTime);
    document.getElementById('finalBest').textContent = formatTime(bestLapTime);
    document.getElementById('finalSpeed').textContent = Math.floor(topSpeed);
    
    document.getElementById('gameOverModal').classList.add('active');
}

// ==================== UTILITIES ====================
function formatTime(seconds) {
    if (seconds === Infinity || !seconds) return '0:00.00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}

// ==================== ANIMATION LOOP ====================
function animate() {
    requestAnimationFrame(animate);
    
    const delta = clock.getDelta();
    
    if (gameRunning && !gamePaused && !settingsOpen && assetsLoaded) {
        // Update race time
        raceTime += delta;
        
        // Update physics
        updatePhysics(delta);
        
        // Update UI
        updateUI();
        
        // Update camera position
        updateCameraPosition();
    }
    
    // Render scene
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
}

// ==================== EXPOSE GLOBALS ====================
window.togglePause = togglePause;
window.resumeGame = resumeGame;
window.changeCamera = changeCamera;
window.resetGame = resetGame;
window.openSettings = openSettings;
window.closeSettings = closeSettings;
window.applySettings = applySettings;
window.resetToDefault = resetToDefault;
window.restartRace = restartRace;
window.quitToMenu = quitToMenu;

// ==================== START THE GAME ====================
init();