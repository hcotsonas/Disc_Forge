// app.js
// Note: In a real project, you would bundle this or import from a CDN like unpkg.
import OpenSCAD from 'https://unpkg.com/openscad-wasm@latest/dist/index.js';

// 1. Hook up the UI
const rimWidthSlider = document.getElementById('rimWidth');
const plhSlider = document.getElementById('plh');
const generateBtn = document.getElementById('generateBtn');
const statusText = document.getElementById('status');

// Update labels when sliders move
rimWidthSlider.addEventListener('input', (e) => document.getElementById('rimWidthVal').innerText = e.target.value);
plhSlider.addEventListener('input', (e) => document.getElementById('plhVal').innerText = e.target.value);

// 2. Function to generate the SCAD string dynamically
function generateScadCode(rimWidth, plh) {
    // We use template literals to inject the slider values directly into the script
    return `
        $fn = 60; // Lower resolution for faster web preview, raise for final export
        
        diameter = 212;
        rim_width = ${rimWidth};
        rim_depth = 12;
        plate_thickness = 1.5;
        dome_height = 4;
        plh = ${plh};
        
        radius = diameter / 2;
        inner_radius = radius - rim_width;
        
        rotate_extrude(angle=360) {
            dome_points = [
                for (x = [0 : 1 : inner_radius]) 
                    [x, rim_depth + dome_height * (1 - pow(x / inner_radius, 2))]
            ];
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
}

// 3. The Core Execution Function
generateBtn.addEventListener('click', async () => {
    statusText.innerText = "Initializing OpenSCAD Engine...";
    generateBtn.disabled = true;

    try {
        // Initialize the WASM module
        const instance = await OpenSCAD(); 
        
        // Get current values
        const currentRimWidth = parseFloat(rimWidthSlider.value);
        const currentPlh = parseFloat(plhSlider.value);
        
        // Build the script
        const scadScript = generateScadCode(currentRimWidth, currentPlh);
        
        statusText.innerText = "Compiling 3D Model... (This may take a few seconds)";
        
        // 4. Run the WASM engine
        // We write the script to the virtual WASM file system, then tell it to output an STL
        instance.FS.writeFile('/disc.scad', scadScript);
        
        // Call the OpenSCAD command line interface within the browser
        instance.callMain(['/disc.scad', '-o', '/disc.stl']);
        
        // 5. Read the generated file back from the virtual file system
        const stlData = instance.FS.readFile('/disc.stl');
        
        // 6. Trigger the download
        downloadBlob(stlData, 'custom_disc.stl', 'model/stl');
        
        statusText.innerText = "Download complete!";
    } catch (error) {
        console.error("Compilation failed:", error);
        statusText.innerText = "Error compiling model. Check console.";
    } finally {
        generateBtn.disabled = false;
    }
});

// Helper function to force a file download in the browser
function downloadBlob(data, filename, mimeType) {
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    
    // Cleanup
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 100);
}