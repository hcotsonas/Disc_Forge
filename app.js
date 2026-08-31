<!DOCTYPE html>
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import OpenSCAD from 'https://unpkg.com/openscad-wasm@latest/dist/index.js';

// ==========================================
// 1. UI & STATE MANAGEMENT
// ==========================================
const discConfigs = {
    driver:   { title: "Driver Configuration",   rimWidth: { min: 18, max: 25, default: 21 },   plh: { min: 4, max: 10, default: 6 } },
    midrange: { title: "Midrange Configuration", rimWidth: { min: 12, max: 17.5, default: 15 }, plh: { min: 3, max: 8, default: 5 } },
    putter:   { title: "Putter Configuration",   rimWidth: { min: 8, max: 11.5, default: 10 },  plh: { min: 1, max: 6, default: 4 } }
};

const elements = {
    menuBtns: document.querySelectorAll('#typeMenu button'),
    title: document.getElementById('discTitle'),
    rimSlider: document.getElementById('rimWidth'),
    plhSlider: document.getElementById('plh'),
    rimVal: document.getElementById('rimWidthVal'),
    plhVal: document.getElementById('plhVal'),
    downloadBtn: document.getElementById('downloadBtn'),
    container: document.getElementById('3d-preview')
};

// Handle Nav Menu Clicks
elements.menuBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        elements.menuBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        const config = discConfigs[e.target.dataset.type];
        elements.title.innerText = config.title;
        
        elements.rimSlider.min = config.rimWidth.min;
        elements.rimSlider.max = config.rimWidth.max;
        elements.rimSlider.value = config.rimWidth.default;
        elements.rimVal.innerText = `${config.rimWidth.default} mm`;

        elements.plhSlider.min = config.plh.min;
        elements.plhSlider.max = config.plh.max;
        elements.plhSlider.value = config.plh.default;
        elements.plhVal.innerText = `${config.plh.default} mm`;

        update3DPreview();
    });
});

// Live slider updates
elements.rimSlider.addEventListener('input', (e) => {
    elements.rimVal.innerText = `${e.target.value} mm`;
    update3DPreview();
});
elements.plhSlider.addEventListener('input', (e) => {
    elements.plhVal.innerText = `${e.target.value} mm`;
    update3DPreview();
});

// ==========================================
// 2. THREE.JS LIVE PREVIEW ENGINE
// ==========================================
let scene, camera, renderer, discMesh;

function initThreeJS() {
    scene = new THREE.Scene();
    
    camera = new THREE.PerspectiveCamera(45, elements.container.clientWidth / elements.container.clientHeight, 1, 1000);
    camera.position.set(0, 150, 300);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(elements.container.clientWidth, elements.container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    elements.container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(100, 200, 50);
    scene.add(dirLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    discMesh = new THREE.Mesh(
        new THREE.BufferGeometry(), 
        new THREE.MeshStandardMaterial({ color: 0x00d2ff, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.2 })
    );
    scene.add(discMesh);

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
    animate();
    
    window.addEventListener('resize', () => {
        camera.aspect = elements.container.clientWidth / elements.container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(elements.container.clientWidth, elements.container.clientHeight);
    });
}

function update3DPreview() {
    const rimWidth = parseFloat(elements.rimSlider.value);
    const plh = parseFloat(elements.plhSlider.value);
    
    const diameter = 212;
    const rimDepth = 12;
    const plateThickness = 1.5;
    const domeHeight = 4;
    
    const radius = diameter / 2;
    const innerRadius = radius - rimWidth;

    const points = [];
    
    for (let x = 0; x <= innerRadius; x += 1) {
        const y = rimDepth + domeHeight * (1 - Math.pow(x / innerRadius, 2));
        points.push(new THREE.Vector2(x, y));
    }
    
    points.push(new THREE.Vector2(innerRadius, rimDepth));
    points.push(new THREE.Vector2(radius - (rimWidth * 0.4), rimDepth + (domeHeight * 0.3)));
    points.push(new THREE.Vector2(radius, plh)); 
    points.push(new THREE.Vector2(radius - 2, 0));
    points.push(new THREE.Vector2(innerRadius, 0));
    points.push(new THREE.Vector2(innerRadius, rimDepth - plateThickness));
    points.push(new THREE.Vector2(0, rimDepth - plateThickness));

    const geometry = new THREE.LatheGeometry(points, 64);
    
    discMesh.geometry.dispose(); 
    discMesh.geometry = geometry;
}

// ==========================================
// 3. OPENSCAD EXPORT ENGINE (WASM)
// ==========================================
elements.downloadBtn.addEventListener('click', async () => {
    const originalText = elements.downloadBtn.innerText;
    elements.downloadBtn.innerText = "Compiling High-Res STL...";
    elements.downloadBtn.disabled = true;

    const rimWidth = elements.rimSlider.value;
    const plh = elements.plhSlider.value;

    const scadScript = `
        $fn = 150; 
        diameter = 212;
        rim_width = ${rimWidth};
        rim_depth = 12;
        plate_thickness = 1.5;
        dome_height = 4;
        plh = ${plh};
        
        radius = diameter / 2;
        inner_radius = radius - rim_width;
        
        rotate_extrude(angle=360) {
            dome_points = [for (x = [0 : 0.5 : inner_radius]) [x, rim_depth + dome_height * (1 - pow(x / inner_radius, 2))]];
            rim_points = [
                [inner_radius, rim_depth],
                [radius - (rim_width * 0.4), rim_depth + (dome_height * 0.3)],
                [radius, plh],
                [radius - 2, 0],
                [inner_radius, 0],
                [inner_radius, rim_depth - plate_thickness],
                [0, rim_depth - plate_thickness]
            ];
            polygon(concat(dome_points, rim_points));
        }
    `;

    try {
        const instance = await OpenSCAD(); 
        instance.FS.writeFile('/disc.scad', scadScript);
        instance.callMain(['/disc.scad', '-o', '/disc.stl']);
        
        const stlData = instance.FS.readFile('/disc.stl');
        
        const blob = new window.Blob([stlData], { type: 'model/stl' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `custom_disc_w${rimWidth}_p${plh}.stl`;
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => { document.body.removeChild(a); window.URL.revokeObjectURL(url); }, 100);
    } catch (error) {
        console.error("Export failed:", error);
        alert("Failed to compile the STL. Please check the console.");
    } finally {
        elements.downloadBtn.innerText = originalText;
        elements.downloadBtn.disabled = false;
    }
});

// ==========================================
// 4. BOOTSTRAP APP
// ==========================================
initThreeJS();
update3DPreview();