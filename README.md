# Disc Forge 🥏
A zero-backend, fully client-side 3D CAD customizer for designing and exporting 3D-printable disc golf discs directly in the browser. 

This application uses a "Two-Engine" architecture, leveraging Three.js for a buttery-smooth live preview and native JavaScript for instantaneous, secure `.stl` file generation. Because everything renders locally on the user's hardware, it is 100% immune to server-side hacks and requires no databases.

## Features
* **Real-Time 3D Rendering:** Instant visual feedback using `Three.js` LatheGeometry as parameters are adjusted.
* **Parametric Aerodynamics:** Dynamically control critical disc dimensions including Parting Line Height (PLH), rim depth, nose bluntness, and inner grip fillets.
* **Class Presets:** Pre-configured mathematical constraints for Drivers, Midranges, and Putters to prevent over-defined geometry.
* **Native STL Export:** Generates high-resolution, mathematically smooth 3D printable meshes locally without relying on external APIs or server compute.

## Quick Start
Because this project utilizes modern JavaScript ES Modules (`import` statements), it must be run through a local web server to bypass strict browser CORS security policies. 

## How to Use
* **Select a Class:** Choose between Driver, Midrange, or Putter at the top. This adjusts the safe maximum and minimum limits for the mathematical model.
* **Shape the Profile:** Use the sidebar sliders to dial in your exact rim dimensions and nose curves. The geometry is programmed with smooth Bezier curve transitions to prevent sharp edges and structural stress points.
* **Export:** Type a custom file name and click "Export STL" to instantly download a high-resolution mesh ready for your slicer.

## 3D Printing Guidelines
* **Orientation:** The mathematical engine forces the top flight plate to be perfectly flat. Print the `.stl` files upside-down on your build plate.
* **Support Structures:** Due to the flat-top design and carefully calculated inner rim slopes, these models can generally be printed without top-side supports when oriented face-down.
