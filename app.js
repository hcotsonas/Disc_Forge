import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';

// ==========================================
// 1. REGULATION CONFIGURATIONS
// ==========================================
const discConfigs = {
    driver: { 
        title: "Driver Configuration", 
        diameter: { min: 210, max: 215, default: 212 },
        rimWidth: { min: 16, max: 25, default: 21 },
        rimDepth: { min: 11, max: 13, default: 12 },
        plh: { min: 5, max: 10, default: 7 },
        totalHeight: { min: 14, max: 18, default: 16 },
        domeCurve: { min: 2.0, max: 4.0, default: 2.5 }
    },
    midrange: { 
        title: "Midrange Configuration", 
        diameter: { min: 212, max: 217, default: 214 },
        rimWidth: { min: 12, max: 16, default: 14 },
        rimDepth: { min: 12, max: 14, default: 13 },
        plh: { min: 3, max: 8, default: 5 },
        totalHeight: { min: 16, max: 20, default: 18 },
        domeCurve: { min: 1.5, max: 3.5, default: 2.0 }
    },
    putter: { 
        title: "Putter Configuration", 
        diameter: { min: 210, max: 214, default: 212 },
        rimWidth: { min: 8, max: 12, default: 10 },
        rimDepth: { min: 13, max: 16, default: 15 },
        plh: { min: 2, max: 6, default: 3 },
        totalHeight: { min: 18, max: 22, default: 20 },
        domeCurve: { min: 1.2, max: 2.5, default: 1.6 }
    }
};

const sliders = ['diameter', 'rimWidth', 'rimDepth', 'plh', 'totalHeight', 'domeCurve'];
const elements = {
    menuBtns: document.querySelectorAll('#typeMenu button'),
    title: document.getElementById('discTitle'),
    downloadBtn: document.getElementById('downloadBtn'),
    container: document.getElementById('3d-preview')
};

// Map sliders and their value displays
sliders.forEach(id => {
    elements[id] = document.getElementById(id);
    elements[`val-${id}`] = document.getElementById(`val-${id}`);
    
    // Live update listener
    elements[id].addEventListener('input', (e) => {
        let suffix = id === 'domeCurve' ? '' : ' mm';
        elements[`val-${id}`].innerText = `${e.target.value}${suffix}`;
        update3DPreview(64); // Fast resolution for UI dragging
    });
});

// Handle Nav Menu Clicks
elements.menuBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        elements.menuBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        const config = discConfigs[e.target.dataset.type];
        elements.title.innerText = config.title;
        
        sliders.forEach(id => {
            elements[id].min = config[id].min;
            elements[id].max = config[id].max;
            elements[id].value = config[id].default;
            let suffix = id === 'domeCurve' ? '' : ' mm';
            elements[`val-${id}`].innerText = `${config[id].default}${suffix}`;
        });
        update3DPreview(64);
    });
});

// ==========================================
// 2. THREE.JS ENGINE & CAD LOGIC
// ==========================================
let scene, camera, renderer, discMesh;

function initThreeJS() {
    scene = new THREE.Scene();
    
    camera = new THREE.PerspectiveCamera(45, elements.container.clientWidth / elements.container.clientHeight, 1, 1000);
    camera.position.set(0, 150, 250);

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

// The Core Math Engine
function update3DPreview(resolution = 64) {
    const diameter = parseFloat(elements.diameter.value);
    const rimWidth = parseFloat(elements.rimWidth.value);
    const rimDepth = parseFloat(elements.rimDepth.value);
    const plh = parseFloat(elements.plh.value);
    const totalHeight = parseFloat(elements.totalHeight.value);
    const domeCurve = parseFloat(elements.domeCurve.value);
    
    const radius = diameter / 2;
    const innerRadius = radius - rimWidth;
    const innerRimSlant = 2.5; // Fixed mm slant on the inside rim wall

    const points = [];
    
    // 1. Center Bottom of Flight Plate (x=0 must be first for a solid object)
    points.push(new THREE.Vector2(0, rimDepth));
    
    // 2. Inner Edge of Flight Plate
    points.push(new THREE.Vector2(innerRadius, rimDepth));
    
    // 3. Inner Rim Wall (slanted down)
    points.push(new THREE.Vector2(innerRadius + innerRimSlant, 0));
    
    // 4. Curved Bottom Nose (Quadratic Bezier from inner wall to PLH)
    for (let i = 1; i <= 10; i++) {
        let t = i / 10;
        let p0 = { x: innerRadius + innerRimSlant, y: 0 };
        let p1 = { x: radius, y: 0 }; // Control point pushes the nose out
        let p2 = { x: radius, y: plh };
        
        let x = (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x;
        let y = (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y;
        points.push(new THREE.Vector2(x, y));
    }

    // 5. Dome Curve (from outer edge PLH back to top center)
    // We step backwards toward 0
    for (let x = radius - 0.5; x > 0; x -= 0.5) {
        let nx = x / radius; // Normalized distance 0 to 1
        // Power function creates the "shoulder" of the disc
        let y = plh + (totalHeight - plh) * (1 - Math.pow(nx, domeCurve));
        points.push(new THREE.Vector2(x, y));
    }
    
    // 6. Top Center of Flight Plate (x=0 must be last to seal the solid volume)
    points.push(new THREE.Vector2(0, totalHeight));

    // Revolve into 3D
    const geometry = new THREE.LatheGeometry(points, resolution);
    discMesh.geometry.dispose(); 
    discMesh.geometry = geometry;
}


// ==========================================
// 3. SECURE STL EXPORT LOGIC
// ==========================================
elements.downloadBtn.addEventListener('click', () => {
    // 1. Crank resolution up to 256 segments so the exported circle is perfectly smooth
    update3DPreview(256); 

    // 2. Parse the mesh into an STL string natively in the browser
    const exporter = new STLExporter();
    const stlString = exporter.parse(scene);

    // 3. Force download
    const blob = new window.Blob([stlString], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Custom_Disc_D${elements.diameter.value}_W${elements.rimWidth.value}.stl`;
    document.body.appendChild(a);
    a.click();
    
    // Cleanup
    setTimeout(() => { 
        document.body.removeChild(a); 
        window.URL.revokeObjectURL(url); 
        // 4. Drop resolution back down so UI slider drag remains fast
        update3DPreview(64);
    }, 100);
});

// Boot the App
initThreeJS();
update3DPreview(64);