// Sección 500: Imports y dependencias
// - Carga de la librería THREE.js y el controlador OrbitControls.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Sección 501: Configuración inicial (DOM y estado)
// - Referencias a elementos del DOM y variables de estado globales.
// ---------- CONFIGURACIÓN INICIAL ----------
const statusText = document.getElementById('status-text');
const runBtn = document.getElementById('runSimulationBtn');
const clearBtn = document.getElementById('clearTrajectoryBtn');
const currentBlockText = document.getElementById('current-block-text');

// Función para actualizar el estado con historial
function updateStatus(text, isActive = true) {
    const line = document.createElement('div');
    line.className = `status-line ${isActive ? 'active' : 'completed'}`;
    line.textContent = text;
    
    // Marcar la línea anterior como completada si existe
    const previousActive = statusText.querySelector('.status-line.active');
    if (previousActive) {
        previousActive.classList.remove('active');
        previousActive.classList.add('completed');
    }
    
    statusText.appendChild(line);
    line.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

let scene, camera, renderer, controls;
let tcpObject;
let trajectoryGroup;
let currentPosition = new THREE.Vector3(0, 0.2, 0); // Posición inicial elevada
let isSimulating = false;

// Sección 502: Materiales para las trayectorias
// - Definición de materiales por tipo de movimiento (MoveJ = azul, MoveL = verde, MoveC = magenta)
// ===== Materiales (MoveJ ahora es continuo) =====
const moveJMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff }); // Azul continuo
const moveLMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 }); // Verde continuo
const moveCMaterial = new THREE.LineBasicMaterial({ color: 0xff00ff }); // Magenta

// Sección 503: Geometría y material para los puntos de marcación
// - Esfera pequeña usada para marcar puntos iniciales/finales en la trayectoria
// Geometría y Material para los Puntos
const pointGeometry = new THREE.SphereGeometry(0.015, 16, 8);
const pointMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 }); // Negro

// Sección 504: Lógica 3D — inicialización de escena y cámara
// - Crea la escena, cámara, renderer, luces, suelo, grid, controles y objetos iniciales (TCP, grupo de trayectoria).
// ---------- LÓGICA 3D (init3D, animate sin cambios) ----------
function init3D() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0f0f0);
    scene.fog = new THREE.Fog(0xf0f0f0, 10, 50);
    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(1.5, 1, 1.5);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    document.getElementById('webgl-container').appendChild(renderer.domElement);
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
    scene.add(hemiLight);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshLambertMaterial({ color: 0xcccccc }));
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    const gridHelper = new THREE.GridHelper(5, 10, 0x888888, 0xbbbbbb);
    scene.add(gridHelper);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.5, 0.2, 0);
    controls.update();
    tcpObject = new THREE.AxesHelper(0.1);
    tcpObject.position.copy(currentPosition);
    scene.add(tcpObject);
    trajectoryGroup = new THREE.Group();
    scene.add(trajectoryGroup);
    statusText.textContent = "Listo para simular trayectoria.";
    animate();
}
// Sección 505: Bucle de render (animate)
// - Actualiza controles y renderiza la escena en cada frame.
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

// ---------- LÓGICA DE EJECUCIÓN DEL PROGRAMA ----------

// Sección 506: Animación del TCP (animateTCPMove)
// - Interpola la posición del objeto TCP desde su posición actual hasta targetPosition en un tiempo dado.
/** Anima el movimiento del TCP (sin cambios) */
function animateTCPMove(targetPosition, duration) {
    return new Promise(resolve => {
        const startPosition = tcpObject.position.clone();
        const startTime = performance.now();
        function animationLoop(currentTime) {
            const elapsedTime = currentTime - startTime;
            let progress = duration > 0 ? Math.min(elapsedTime / duration, 1) : 1;
            tcpObject.position.lerpVectors(startPosition, targetPosition, progress);
            if (progress < 1) {
                requestAnimationFrame(animationLoop);
            } else {
                tcpObject.position.copy(targetPosition);
                currentPosition.copy(targetPosition);
                resolve();
            }
        }
        requestAnimationFrame(animationLoop);
    });
}

// Sección 507: Dibujo de líneas de la trayectoria (drawTrajectoryLine)
// - Añade segmentos de línea a `trajectoryGroup` si la distancia entre puntos es significativa.
/** Dibuja una línea de trayectoria (sin cambios) */
function drawTrajectoryLine(startPoint, endPoint, material) {
    if (startPoint.distanceToSquared(endPoint) < 0.000001) { return; }
    const points = [startPoint.clone(), endPoint.clone()];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, material);
    // Ya no necesitamos 'computeLineDistances' porque todos los materiales son LineBasicMaterial
    trajectoryGroup.add(line);
}

// Sección 508: Marcado de puntos (markPoint)
// - Crea y añade un mesh esférico para marcar un punto en la trayectoria.
/** Crea una esfera negra en la posición dada (sin cambios) */
function markPoint(position) {
    const pointMesh = new THREE.Mesh(pointGeometry, pointMaterial);
    pointMesh.position.copy(position);
    trajectoryGroup.add(pointMesh);
}

// Sección 509: Limpieza de la trayectoria (clearTrajectory)
// - Elimina objetos del grupo `trajectoryGroup`, resetea TCP y estado.
/** Limpia la trayectoria (sin cambios) */
function clearTrajectory() {
    while(trajectoryGroup.children.length > 0){
        const object = trajectoryGroup.children[0];
        if (object.geometry && object.geometry !== pointGeometry) {
             object.geometry.dispose();
        }
        trajectoryGroup.remove(object);
    }
    currentPosition.set(0, 0.2, 0);
    tcpObject.position.copy(currentPosition);
    statusText.innerHTML = ''; // Limpia el historial
    updateStatus("Trayectoria limpiada.");
    currentBlockText.textContent = "-";
}

// Sección 510: Ejecución principal del programa (runProgramSimulation)
// - Lee el programa desde localStorage y ejecuta cada bloque en secuencia.
/** Función principal que lee y ejecuta el programa (sin cambios) */
async function runProgramSimulation() {
    if (isSimulating) { return; }
    const programJSON = localStorage.getItem('robotProgramForSimulation');
    if (!programJSON || programJSON === '[]') { /* ... */ return; }
    const program = JSON.parse(programJSON);
    isSimulating = true; runBtn.disabled = true; clearBtn.disabled = true;
    currentBlockText.textContent = "Iniciando...";
    clearTrajectory();
    markPoint(currentPosition); // Marcar el punto inicial
    updateStatus("Iniciando simulación de trayectoria...");
    for (const block of program) {
        await executeBlock(block);
        if (!isSimulating) break;
    }
    updateStatus(isSimulating ? "Simulación completada." : "Simulación cancelada.", false);
    currentBlockText.textContent = isSimulating ? "FIN" : "CANCELADO";
    isSimulating = false; runBtn.disabled = false; clearBtn.disabled = false;
}

// Sección 511: Ejecutar un bloque del programa (executeBlock)
// - Interpreta y simula un único bloque (move, wait, IO, move circular, etc.).
/**
 * Ejecuta un solo bloque del programa
 * (MODIFICADO para MoveJ y MoveL)
 */
async function executeBlock(block) {
    if (!block) return;
    
    // Mostrar info del bloque
    let blockInfo = `${block.type}`;
    if (block.type === 'move_circular_block') {
         blockInfo += ` (Via: X:${block.via_x ?? 'N/A'}... End: X:${block.end_x ?? 'N/A'}...)`;
     } else if (block.type.includes('move_')) {
         blockInfo += ` (X:${block.x ?? 'N/A'} Y:${block.y ?? 'N/A'} Z:${block.z ?? 'N/A'})`;
     } else if (block.type === 'wait_block') {
        blockInfo += ` (${block.time || 1}s)`;
    } else if (block.type.includes('_do_') || block.type.includes('_di_')) {
        blockInfo += ` (Pin:${block.pin} Estado:${block.state == 1 ? 'ON' : 'OFF'})`;
    }
    currentBlockText.textContent = blockInfo;
    
    const previousPosition = currentPosition.clone(); 

    // Procesar el bloque
    switch (block.type) {
        
    // Sección 512: MoveJ / MoveL segmentados
    // - Divide el movimiento en segmentos y anima cada segmento por separado.
    case 'move_block': // MoveJ -> Azul continuo, curvado
    case 'move_linear_block': // MoveL -> Verde continuo, recto
            { // Usar un bloque de código para crear variables locales
                updateStatus(`Moviendo TCP a (X:${block.x ?? 0}, Y:${block.y ?? 0}, Z:${block.z ?? 0})...`);
                
                const startPoint = previousPosition.clone();
                const targetPos = new THREE.Vector3(
                    (block.x ?? 0) / 1000,
                    (block.z ?? 0) / 1000, // Z -> Y
                    -(block.y ?? 0) / 1000 // Y -> -Z
                );
                
                const lineMaterial = block.type === 'move_linear_block' ? moveLMaterial : moveJMaterial;

                const numSegments = 15; // 15 segmentos para suavidad
                const totalDuration = 1000; // 1 segundo total
                const segmentDuration = totalDuration / numSegments;

                // Crear la curva o línea
                let curve;
                if (block.type === 'move_linear_block') {
                    // Para MoveL, crear una curva de línea recta
                    curve = new THREE.LineCurve3(startPoint, targetPos);
                } else {
                    // Para MoveJ, simular un arco simple.
                    // Crear un punto de control a medio camino, pero "desviado" para que no sea recto.
                    const midPoint = new THREE.Vector3().lerpVectors(startPoint, targetPos, 0.5);
                    // "Elevar" el punto medio para crear una curva (simplificación)
                    midPoint.y += startPoint.distanceTo(targetPos) * 0.25; 
                    curve = new THREE.QuadraticBezierCurve3(startPoint, midPoint, targetPos);
                }

                // Obtener los puntos de la trayectoria
                const pointsOnCurve = curve.getPoints(numSegments);
                
                let segmentStartPoint = startPoint;
                
                for (let i = 1; i < pointsOnCurve.length; i++) {
                    if (!isSimulating) break;
                    
                    const segmentEndPoint = pointsOnCurve[i];
                    await animateTCPMove(segmentEndPoint, segmentDuration); // Mueve TCP y actualiza currentPosition
                    drawTrajectoryLine(segmentStartPoint, currentPosition, lineMaterial); // Dibuja el segmento
                    segmentStartPoint.copy(currentPosition); // El nuevo inicio es la posición actual
                }

                if (isSimulating) {
                    tcpObject.position.copy(targetPos);
                    currentPosition.copy(targetPos);
                    markPoint(currentPosition); // Marcar el punto final del movimiento
                }
            }
            break;
            
    // Sección 513: Bloque de espera (wait_block)
    // - Pausa la simulación el tiempo indicado.
    case 'wait_block':
            const time = block.time || 1;
            updateStatus(`Esperando ${time} segundo(s)...`);
            await new Promise(resolve => setTimeout(resolve, time * 1000));
            break;

       // Sección 514: Bloques de IO (set_do / wait_di)
       // - Simulan una operación de E/S con una breve espera.
       case 'set_do_block': case 'wait_di_block':
           updateStatus(`Ejecutando IO...`);
           await new Promise(resolve => setTimeout(resolve, 300));
           break;
        
       // Sección 515: MoveC (movimiento circular)
       // - Calcula una curva cuadrática usando punto vía y punto final, y la recorre en segmentos.
       case 'move_circular_block':
           updateStatus(`Mover Circular...`);
             
             const startPointC = previousPosition.clone(); 
             const viaPos = new THREE.Vector3(
                 (block.via_x ?? 0) / 1000, (block.via_z ?? 0) / 1000, -(block.via_y ?? 0) / 1000
             );
             const endPosC = new THREE.Vector3(
                 (block.end_x ?? 0) / 1000, (block.end_z ?? 0) / 1000, -(block.end_y ?? 0) / 1000
             );

             if (isNaN(viaPos.x) || isNaN(viaPos.y) || isNaN(viaPos.z) ||
                 isNaN(endPosC.x) || isNaN(endPosC.y) || isNaN(endPosC.z)) {
                 statusText.textContent = "Error en datos de MoveC.";
                 isSimulating = false;
                 break;
             }

             const numSegmentsC = 30; // Más segmentos para suavidad
             const curveC = new THREE.QuadraticBezierCurve3(startPointC, viaPos, endPosC);
             const pointsOnCurveC = curveC.getPoints(numSegmentsC); 
             const totalArcLength = curveC.getLength();
             const speedMs = block.speed ? (block.speed / 1000) : 0.1;
             const moveDuration = (speedMs > 0 && totalArcLength > 0) ? (totalArcLength / speedMs) * 1000 : 2000;
             const segmentDurationC = moveDuration / numSegmentsC;

             updateStatus(`Moviendo en arco (${numSegmentsC} segmentos)...`);
             
             let segmentStartPointC = startPointC;
             
             for (let i = 1; i < pointsOnCurveC.length; i++) {
                 if (!isSimulating) break;
                 const segmentEndPointC = pointsOnCurveC[i];
                 await animateTCPMove(segmentEndPointC, segmentDurationC);
                 drawTrajectoryLine(segmentStartPointC, currentPosition, moveCMaterial); 
                 segmentStartPointC.copy(currentPosition); 
             }
             
             if (isSimulating) {
                 tcpObject.position.copy(endPosC);
                 currentPosition.copy(endPosC);
                 markPoint(currentPosition);
             }
             break;
        
       // Sección 516: Caso por defecto
       // - Manejo de bloques no reconocidos (no simulados).
       default:
           updateStatus(`Bloque '${block.type}' no simulado.`);
           await new Promise(resolve => setTimeout(resolve, 100));
           break;
    }
}

// Sección 517: Inicialización y manejo de eventos
// - Enlaces de botones, resize y llamada a init3D.
// ---------- INICIALIZACIÓN Y EVENTOS ----------
runBtn.addEventListener('click', runProgramSimulation);
clearBtn.addEventListener('click', clearTrajectory);

window.addEventListener('resize', () => {
    if (camera && renderer) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }
});

init3D();