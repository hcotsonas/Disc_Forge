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
        rimWidth: { min: 16, max: 25, default: 21 }, // Wide rim
        rimDepth: { min: 10, max: 14, default: 12 },
        fpThickness: { min: 1.2, max: 4.0, default: 2.0 },
        plh: { min: 2, max: 10, default: 4 },
        noseBluntness: { min: 0, max: 8, default: 0 }, // Sharp point
        shoulderCurve: { min: 6, max: 20, default: 15 },
        innerCurve: { min: 1, max: 8, default: 3 }
    },
    midrange: { 
        title: "Midrange Configuration", 
        diameter: { min: 212, max: 217, default: 214 },
        rimWidth: { min: 10, max: 16, default: 11 }, // Same as putter to start
        rimDepth: { min: 11, max: 15, default: 13 },
        fpThickness: { min: 1.5, max: 4.0, default: 2.0 },
        plh: { min: 3, max: 8, default: 6 },
        noseBluntness: { min: 0, max: 8, default: 3 }, // Rounded leading edge
        shoulderCurve: { min: 4, max: 15, default: 10 },
        innerCurve: { min: 2, max: 8, default: 5 }
    },
    putter: { 
        title: "Putter Configuration", 
        diameter: { min: 210, max: 214, default: 212 },
        rimWidth: { min: 8, max: 12, default: 11 }, // Same as midrange to start
        rimDepth: { min: 13, max: 17, default: 15 },
        fpThickness: { min: 1.5, max: 4.0, default: 2.5 },
        plh: { min: 4, max: 12, default: 9 },
        noseBluntness: { min: 0, max: 8, default: 5 }, // Flat edge with rounding
        shoulderCurve: { min: 2, max: 12, default: 5 },
        innerCurve: { min: 3, max: 10, default: 6 }
    }
};

const sliders = ['diameter', 'rimWidth', 'rimDepth', 'fpThickness', 'plh', 'noseBluntness', 'shoulderCurve', 'innerCurve'];
const elements = {
    menuBtns: document.querySelectorAll('#typeMenu button'),
    title: document.getElementById('discTitle'),
    fileName: document.getElementById('fileName'),
    downloadBtn: document.getElementById('downloadBtn'),
    container: document.getElementById('3d-preview')
};

sliders.forEach(id => {
    elements[id] = document.getElementById(id);
    elements[`val-${id}`] = document.getElementById(`val-${id}`);
    
    elements[id].addEventListener('input', (e) => {
        elements[`val-${id}`].innerText = `${e.target.value} mm`;
        update3DPreview(64); 
    });
});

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
            elements[`val-${id}`].innerText = `${config[id].default} mm`;
        });
        
        elements.fileName.value = `${e.target.dataset.type.charAt(0).toUpperCase() + e.target.dataset.type.slice(1)}`;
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

function update3DPreview(resolution = 64) {
    const diameter = parseFloat(elements.diameter.value);
    const rimWidth = parseFloat(elements.rimWidth.value);
    const rimDepth = parseFloat(elements.rimDepth.value);
    const fpThickness = parseFloat(elements.fpThickness.value);
    const plh = parseFloat(elements.plh.value);
    const noseBluntness = parseFloat(elements.noseBluntness.value);
    const shoulderCurve = parseFloat(elements.shoulderCurve.value);
    const innerCurve = parseFloat(elements.innerCurve.value);
    
    const radius = diameter / 2;
    const innerRadius = radius - rimWidth;
    const totalHeight = rimDepth + fpThickness;
    const innerRimSlant = 2.5; 

    const points = [];
    
    // 1. Center Bottom of Flight Plate
    points.push(new THREE.Vector2(0, rimDepth));
    
    // 2. Underside Plate to Finger Grip Fillet
    points.push(new THREE.Vector2(innerRadius - innerCurve, rimDepth));
    
    // 3. Inner Finger Grip (Bezier Fillet)
    for (let i = 1; i <= 10; i++) {
        let t = i / 10;
        let p0 = { x: innerRadius - innerCurve, y: rimDepth }; 
        let p1 = { x: innerRadius + innerRimSlant, y: rimDepth }; 
        let p2 = { x: innerRadius + innerRimSlant, y: rimDepth - innerCurve };
        
        points.push(new THREE.Vector2(
            (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x,
            (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y
        ));
    }
    
    // 4. Inner Rim Base (Rounded Bottom Edge)
    for (let i = 1; i <= 10; i++) {
        let t = i / 10;
        let p0 = points[points.length-1]; 
        let p1 = { x: innerRadius + innerRimSlant, y: 0 }; 
        let p2 = { x: innerRadius + innerRimSlant + 2, y: 0 };
        
        points.push(new THREE.Vector2(
            (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x,
            (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y
        ));
    }

    // 5. Outer Bottom Nose (Curved up to the bottom of the blunt edge)
    const noseBottomY = Math.max(0, plh - noseBluntness);
    for (let i = 1; i <= 15; i++) {
        let t = i / 15;
        let p0 = points[points.length-1];
        let p1 = { x: radius, y: 0 }; // Pulls the bottom rim outward securely
        let p2 = { x: radius, y: noseBottomY };
        
        points.push(new THREE.Vector2(
            (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x,
            (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y
        ));
    }

    // 6. The Blunt Edge / Flat Nose (with a tiny 0.5mm Bezier rounding)
    if (noseBluntness > 0) {
        for (let i = 1; i <= 5; i++) {
            let t = i / 5;
            let p0 = points[points.length-1];
            let p1 = { x: radius + 0.5, y: p0.y + (plh - p0.y) * 0.5 }; // Adds slight physical rounding
            let p2 = { x: radius, y: plh };
            points.push(new THREE.Vector2(
                (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x,
                (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y
            ));
        }
    }

    // 7. Top Edge Shoulder (From PLH curving up to the flat top)
    for (let i = 1; i <= 15; i++) {
        let t = i / 15;
        let p0 = points[points.length-1];
        let p1 = { x: radius, y: totalHeight }; 
        let p2 = { x: radius - shoulderCurve, y: totalHeight }; 
        
        points.push(new THREE.Vector2(
            (1-t)*(1-t)*p0.x + 2*(1-t)*t*p1.x + t*t*p2.x,
            (1-t)*(1-t)*p0.y + 2*(1-t)*t*p1.y + t*t*p2.y
        ));
    }
    
    // 8. Perfectly Flat Top Plate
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
    update3DPreview(256); 

    const exporter = new STLExporter();
    const stlString = exporter.parse(scene);

    const blob = new window.Blob([stlString], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    
    let customName = elements.fileName.value.trim().replace(/[^a-z0-9_-]/gi, '_');
    if (!customName) customName = 'Custom_Disc';

    const a = document.createElement('a');
    a.href = url;
    a.download = `${customName}.stl`;
    document.body.appendChild(a);
    a.click();
    
    setTimeout(() => { 
        document.body.removeChild(a); 
        window.URL.revokeObjectURL(url); 
        update3DPreview(64);
    }, 100);
});

// Boot the App
initThreeJS();
update3DPreview(64);